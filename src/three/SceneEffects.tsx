import {
  ContactShadows,
  Environment,
  Lightformer,
  Sparkles,
} from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";

export default function SceneEffects() {
  return (
    <>
      {/* Studio lightformers via Environment */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={2} position={[0, 5, 0]} scale={[10, 1, 1]} color="#9aa5ff" />
        <Lightformer intensity={1.5} position={[-5, 1, 1]} scale={[3, 4, 1]} color="#4f46e5" />
        <Lightformer intensity={1.5} position={[5, 1, 1]} scale={[3, 4, 1]} color="#1fd396" />
        <Lightformer intensity={0.8} position={[0, -3, 5]} scale={[10, 4, 1]} color="#1a1f6b" />
      </Environment>

      {/* Ambient atmospheric sparkles */}
      <Sparkles count={60} scale={[10, 4, 10]} size={2} speed={0.3} opacity={0.5} color="#7c83ff" />

      <ContactShadows position={[0, -0.39, 0]} opacity={0.6} scale={12} blur={2.6} far={5} resolution={1024} />

      <EffectComposer multisampling={0}>
        <Bloom intensity={1.1} luminanceThreshold={0.25} luminanceSmoothing={0.85} mipmapBlur />
        <Vignette eskil={false} offset={0.18} darkness={0.9} />
      </EffectComposer>
    </>
  );
}
