import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Matrix3,
  Matrix4,
  Mesh,
  Vector3,
  type Material,
  type Object3D,
} from "three";

export type CakePart = {
  geometry: BufferGeometry;
  material: Material;
};

export type CakeSlice = {
  /** Direction this slice slides in when the cake is cut, in the cake's space. */
  direction: [number, number];
  parts: CakePart[];
};

export type SlicedCake = {
  slices: CakeSlice[];
  /** The board and anything below the cake: it stays put when the cake is cut. */
  base: CakePart[];
  /** Measurements for the solid filling that hides the shell's open cut faces. */
  filling: { radius: number; bottom: number; top: number };
};

type Bucket = {
  material: Material;
  positions: number[];
  normals: number[];
  uvs: number[];
};

/**
 * Splits a loaded cake into wedge-shaped slices by sorting its triangles around
 * the vertical axis. Slicing geometry at load time keeps the interaction real:
 * every wedge can be lifted off the board on its own, and the board stays whole.
 *
 * The model's own cake occupies the middle of its height, under the decorations
 * and above the board, which is how the filling size and the board are found.
 */
export function sliceCake(root: Object3D, count: number): SlicedCake | null {
  root.updateMatrixWorld(true);

  const bounds = new Box3().setFromObject(root);
  const height = bounds.max.y - bounds.min.y;
  if (!(height > 0)) return null;

  const standTop = bounds.min.y + height * 0.3;
  const step = (Math.PI * 2) / count;
  const sliceBuckets = Array.from({ length: count }, () => new Map<Material, Bucket>());
  const baseBuckets = new Map<Material, Bucket>();

  const matrix = new Matrix4();
  const normalMatrix = new Matrix3();
  const point = new Vector3();
  const normal = new Vector3();
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  let radius = 0;
  let triangles = 0;

  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;

    const geometry = mesh.geometry;
    const position = geometry.getAttribute("position");
    if (!position) return;

    const uv = geometry.getAttribute("uv");
    const index = geometry.getIndex();
    const triangleCount = Math.floor(
      (index ? index.count : position.count) / 3,
    );

    mesh.updateWorldMatrix(true, false);
    matrix.copy(mesh.matrixWorld);
    normalMatrix.getNormalMatrix(matrix);

    const onBoard = new Box3().setFromObject(mesh).max.y <= standTop;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const buckets = sliceBuckets.map((map) => bucketFor(map, material));

    for (let triangle = 0; triangle < triangleCount; triangle += 1) {
      let bucket = onBoard ? bucketFor(baseBuckets, material) : null;
      let wedge = 0;

      for (let corner = 0; corner < 3; corner += 1) {
        const vertex = index ? index.getX(triangle * 3 + corner) : triangle * 3 + corner;
        point.fromBufferAttribute(position, vertex).applyMatrix4(matrix);
        corners[corner].copy(point);
        if (!onBoard) radius = Math.max(radius, Math.hypot(point.x, point.z));
      }

      if (!onBoard) {
        const centerX = (corners[0].x + corners[1].x + corners[2].x) / 3;
        const centerZ = (corners[0].z + corners[1].z + corners[2].z) / 3;
        const angle = (Math.atan2(centerZ, centerX) + Math.PI * 2) % (Math.PI * 2);
        wedge = Math.round(angle / step) % count;
        bucket = buckets[wedge];
      }

      if (!bucket) continue;
      triangles += 1;

      for (let corner = 0; corner < 3; corner += 1) {
        const vertex = index ? index.getX(triangle * 3 + corner) : triangle * 3 + corner;
        bucket.positions.push(corners[corner].x, corners[corner].y, corners[corner].z);

        if (geometry.getAttribute("normal")) {
          normal
            .fromBufferAttribute(geometry.getAttribute("normal"), vertex)
            .applyMatrix3(normalMatrix)
            .normalize();
          bucket.normals.push(normal.x, normal.y, normal.z);
        } else {
          bucket.normals.push(0, 1, 0);
        }

        if (uv) bucket.uvs.push(uv.getX(vertex), uv.getY(vertex));
        else bucket.uvs.push(0, 0);
      }
    }
  });

  if (!triangles) return null;

  return {
    slices: sliceBuckets.map((map, index) => ({
      direction: [
        Math.cos(index * step),
        Math.sin(index * step),
      ],
      parts: [...map.values()].map(toPart),
    })),
    base: [...baseBuckets.values()].map(toPart),
    filling: {
      radius: radius * 0.94,
      bottom: standTop,
      top: bounds.min.y + height * 0.68,
    },
  };
}

function bucketFor(buckets: Map<Material, Bucket>, material: Material) {
  let bucket = buckets.get(material);
  if (!bucket) {
    bucket = { material, positions: [], normals: [], uvs: [] };
    buckets.set(material, bucket);
  }
  return bucket;
}

function toPart(bucket: Bucket): CakePart {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(bucket.positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(bucket.normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(bucket.uvs, 2));
  geometry.computeBoundingSphere();
  return { geometry, material: bucket.material };
}
