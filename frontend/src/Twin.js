import React, {
  Component,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei/core/Gltf";
import { Box3, Vector3 } from "three";

const fallback = (
  <p className="notice">
    3D view unavailable. The chart and controls still work.
  </p>
);

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? fallback : this.props.children;
  }
}

function Human({ color, ready, paused }) {
  const { scene } = useGLTF("/models/human.glb");
  const group = useRef();
  const materials = useRef(new Map());

  useLayoutEffect(() => {
    const parent = group.current;
    const model = scene.clone(true);
    const copies = materials.current;
    function copy(m) {
      if (!copies.has(m)) copies.set(m, m.clone());
      return copies.get(m);
    }
    model.traverse((obj) => {
      if (obj.isMesh)
        obj.material = Array.isArray(obj.material)
          ? obj.material.map(copy)
          : copy(obj.material);
    });
    const box = new Box3().setFromObject(model);
    const scale = 3.08 / box.getSize(new Vector3()).y;
    model.position.sub(box.getCenter(new Vector3())).multiplyScalar(scale);
    model.scale.multiplyScalar(scale);
    parent.add(model);
    ready(true);
    return () => {
      parent.remove(model);
      copies.forEach((m) => m.dispose());
      copies.clear();
    };
  }, [scene, ready]);

  useLayoutEffect(() => {
    materials.current.forEach((m) => {
      m.color?.set(color);
      if (m.emissive) {
        m.emissive.set(color);
        m.emissiveIntensity = 0.18;
      }
    });
  }, [scene, color]);
  useFrame((_, delta) => {
    if (!paused) group.current.rotation.y += 0.12 * Math.min(delta, 0.1);
  });
  return <group ref={group} rotation={[0, Math.PI, 0]} dispose={null} />;
}

export default function Twin({ color }) {
  const [loaded, ready] = useState(false);
  const [lost, setLost] = useState(false);
  const [paused, pause] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  if (lost) return fallback;
  return (
    <Boundary>
      {!loaded && <p className="notice">Loading 3D model…</p>}
      <Canvas
        camera={{ position: [0, 0, 5], fov: 40 }}
        dpr={[1, 1.5]}
        frameloop={paused ? "demand" : "always"}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener(
            "webglcontextlost",
            () => setLost(true),
            { once: true },
          )
        }
        fallback={fallback}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[4, 5, 4]} intensity={1.65} />
        <pointLight position={[-2, 1, 2]} intensity={6} color={color} />
        <Suspense fallback={null}>
          <Human color={color} ready={ready} paused={paused} />
        </Suspense>
      </Canvas>
      {loaded && (
        <button className="motion" onClick={() => pause(!paused)}>
          {paused ? "Rotate" : "Pause"} 3D
        </button>
      )}
    </Boundary>
  );
}
