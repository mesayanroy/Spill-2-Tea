import { EffectComposer, N8AO, Bloom, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { QUALITY } from '../quality';
import { useStore } from '../store';

export function Effects() {
  const q = useStore((s) => s.quality), { msaa, ao, aoSamples, bloom } = QUALITY[q];
  return (
    <EffectComposer key={q} multisampling={msaa} enableNormalPass={false}>
      {ao === 'off' ? <></> : <N8AO halfRes={ao === 'half'} aoRadius={0.7} distanceFalloff={0.6} intensity={3} aoSamples={aoSamples} denoiseSamples={ao === 'half' ? 4 : 8} denoiseRadius={12} color="#1a120c" />}
      {bloom ? <Bloom mipmapBlur intensity={0.35} luminanceThreshold={1.1} luminanceSmoothing={0.3} /> : <></>}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.25} darkness={0.42} />
      {msaa ? <></> : <SMAA />}
    </EffectComposer>
  );
}
