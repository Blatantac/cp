import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  SMAAEffect,
  VignetteEffect,
  NoiseEffect,
  ChromaticAberrationEffect,
  ToneMappingEffect,
  HueSaturationEffect,
  BrightnessContrastEffect,
  BlendFunction,
  ToneMappingMode,
  SMAAPreset,
} from 'postprocessing';

export function createPostFX(renderer, scene, camera, settings) {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });

  const bloom = new BloomEffect({
    intensity: settings.bloom,
    luminanceThreshold: 0.72,
    luminanceSmoothing: 0.22,
    mipmapBlur: true,
    radius: 0.62,
  });

  const hue = new HueSaturationEffect({ hue: 0, saturation: -0.04 });
  const contrast = new BrightnessContrastEffect({ brightness: -0.015, contrast: 0.1 });
  const ca = new ChromaticAberrationEffect({
    offset: new THREE.Vector2(0.0005, 0.0005),
    radialModulation: true,
    modulationOffset: 0.4,
  });
  const vignette = new VignetteEffect({ offset: 0.3, darkness: 0.52 });
  const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
  noise.blendMode.opacity.value = settings.grain * 0.16;
  const smaa = new SMAAEffect({ preset: SMAAPreset.MEDIUM });
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });

  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, bloom));
  composer.addPass(new EffectPass(camera, ca, noise, vignette, hue, contrast, tone));
  composer.addPass(new EffectPass(camera, smaa));

  return {
    composer,
    bloom,
    ca,
    noise,
    vignette,
    apply(settings) {
      bloom.intensity = settings.bloomOn ? settings.bloom : 0;
      bloom.blendMode.opacity.value = settings.bloomOn ? 1 : 0;
      const ab = 0.00018 + settings.aberration * 0.0009;
      ca.offset.set(ab, ab);
      noise.blendMode.opacity.value = settings.grain * 0.16;
    },
  };
}
