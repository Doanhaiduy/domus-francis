import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetUrl } from "@/lib/asset-url";

const loader = new GLTFLoader();
loader.setCrossOrigin("anonymous");
const modelCache = new Map<string, Promise<THREE.Group | null>>();

function loadCachedModel(modelName: string): Promise<THREE.Group | null> {
  const cached = modelCache.get(modelName);
  if (cached) return cached;

  const url = assetUrl(`/tour3d/models/${modelName}.glb`);
  const promise = fetch(url, { method: "HEAD" })
    .then((res) => {
      if (!res.ok) return null;
      return new Promise<THREE.Group | null>((resolve) => {
        loader.load(
          url,
          (gltf) => {
            // Chỉnh nhẹ độ nhám cho vật liệu quá bóng (chạy 1 lần cho mỗi model cache)
            gltf.scene.traverse((obj) => {
              if (!(obj instanceof THREE.Mesh)) return;
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const mat of mats) {
                if (
                  mat instanceof THREE.MeshStandardMaterial &&
                  !mat.roughnessMap &&
                  mat.roughness < 0.35 &&
                  mat.metalness < 0.2
                ) {
                  mat.roughness = 0.55;
                }
              }
            });
            resolve(gltf.scene);
          },
          undefined,
          () => resolve(null)
        );
      });
    })
    .catch(() => null);

  modelCache.set(modelName, promise);
  return promise;
}

/**
 * Kiểm tra xem có file model thật ở `/public/tour3d/models/<modelName>.glb` hay không.
 * Nếu có: tự động căn tỉ lệ theo `targetHeight`, đặt đáy chạm y = 0 và thay thế hình khối procedural.
 * Nếu chưa có: giữ nguyên bản dựng sẵn (không log lỗi).
 */
export function tryAttachGltfReplacement(
  targetGroup: THREE.Group,
  modelName: string,
  targetHeight: number,
  rotYOffset = 0,
  exactSize?: [number, number, number],
  materialColorOverrides?: Record<string, string>
): void {
  void loadCachedModel(modelName).then((template) => {
    if (!template || !targetGroup.parent) return;
    // Kiểm tra targetGroup vẫn còn gắn vào scene (tránh gắn vào node đã bị dispose khi rebuild)
    let root: THREE.Object3D = targetGroup;
    while (root.parent) root = root.parent;
    if (!(root instanceof THREE.Scene)) return;

    const instance = template.clone(true);
    const wrapper = new THREE.Group();
    wrapper.userData.sharedGltf = true;
    if (rotYOffset !== 0) instance.rotation.y = rotYOffset;
    wrapper.add(instance);
    wrapper.updateMatrixWorld(true);

    // Tính kích thước thật sau khi xoay để căn tỉ lệ chuẩn xác và không bị lệch tâm
    const box = new THREE.Box3().setFromObject(wrapper);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y <= 0.0001) return;

    if (exactSize) {
      const [w, h, d] = exactSize;
      wrapper.scale.set(
        w / Math.max(size.x, 0.0001),
        h / size.y,
        d / Math.max(size.z, 0.0001)
      );
    } else {
      const scale = targetHeight / size.y;
      wrapper.scale.setScalar(scale);
    }

    // Đặt đáy chạm y = 0 và căn tâm XZ
    wrapper.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(wrapper);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    wrapper.position.set(-center.x, -scaledBox.min.y, -center.z);

    const furnitureId =
      targetGroup.userData.furnitureId ?? targetGroup.parent?.userData.furnitureId;

    const overrideMaterial = (mat: THREE.Material): THREE.Material => {
      if (!materialColorOverrides) return mat;
      const hex = materialColorOverrides[mat.name] ?? materialColorOverrides["*"];
      if (!hex) return mat;
      const cloned = mat.clone();
      if ("color" in cloned && cloned.color instanceof THREE.Color) {
        cloned.color.set(hex);
      }
      return cloned;
    };

    wrapper.traverse((obj) => {
      obj.userData.sharedGltf = true;
      if (furnitureId !== undefined) {
        obj.userData.furnitureId = furnitureId;
      }
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (materialColorOverrides) {
          obj.material = Array.isArray(obj.material)
            ? obj.material.map(overrideMaterial)
            : overrideMaterial(obj.material);
        }
      }
    });

    // Ẩn các mesh procedural cũ (giữ shadow blob nếu là PlaneGeometry nằm sát sàn)
    for (const child of targetGroup.children) {
      if (child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry) continue;
      child.visible = false;
    }
    targetGroup.add(wrapper);
  });
}
