import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const modelCache = new Map<string, Promise<THREE.Group | null>>();

function loadCachedModel(modelName: string): Promise<THREE.Group | null> {
  const cached = modelCache.get(modelName);
  if (cached) return cached;

  const url = `/tour3d/models/${modelName}.glb`;
  const promise = fetch(url, { method: "HEAD" })
    .then((res) => {
      if (!res.ok) return null;
      return new Promise<THREE.Group | null>((resolve) => {
        loader.load(
          url,
          (gltf) => resolve(gltf.scene),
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
  rotYOffset = 0
) {
  void loadCachedModel(modelName).then((template) => {
    if (!template || !targetGroup.parent) return;
    const instance = template.clone(true);

    // Tính kích thước thật của model để chuẩn hóa chiều cao
    const box = new THREE.Box3().setFromObject(instance);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y <= 0.001) return;

    const scale = targetHeight / size.y;
    instance.scale.setScalar(scale);

    // Đặt đáy chạm y = 0 và căn tâm XZ
    const scaledBox = new THREE.Box3().setFromObject(instance);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    instance.position.set(-center.x, -scaledBox.min.y, -center.z);
    if (rotYOffset !== 0) instance.rotation.y = rotYOffset;

    instance.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    // Ẩn các mesh procedural cũ (giữ shadow blob nếu là PlaneGeometry nằm sát sàn)
    for (const child of targetGroup.children) {
      if (child instanceof THREE.Mesh && child.geometry instanceof THREE.PlaneGeometry) continue;
      child.visible = false;
    }
    targetGroup.add(instance);
  });
}
