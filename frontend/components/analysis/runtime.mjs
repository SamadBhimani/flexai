// Only one pose inference per video frame. Sessions and weights survive stop/start/navigation.
const poses = new Map();
let classifierPromise;
export function getPoseModel(heavy = false) {
  const key = heavy ? "heavy" : "lite";
  if (!poses.has(key))
    poses.set(
      key,
      (async () => {
        try {
          const path = "/vision/vision_bundle.mjs";
          const mp = await import(/* webpackIgnore: true */ path);
          const files = await mp.FilesetResolver.forVisionTasks("/vision/wasm");
          return await mp.PoseLandmarker.createFromOptions(files, {
            baseOptions: {
              modelAssetPath: `/vision/pose_landmarker_${key}.task`,
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            numPoses: 2,
            minPoseDetectionConfidence: 0.65,
            minTrackingConfidence: 0.65,
            minPosePresenceConfidence: 0.65,
          });
        } catch (error) {
          poses.delete(key);
          throw error;
        }
      })(),
    );
  return poses.get(key);
}
export function getClassifier() {
  if (!classifierPromise)
    classifierPromise = (async () => {
      try {
        const path = "/vision/ort/ort.wasm.min.mjs";
        const ort = await import(/* webpackIgnore: true */ path);
        ort.env.wasm.wasmPaths = "/vision/ort/";
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
        const response = await fetch("/vision/classifier/manifest.json");
        if (!response.ok) throw Error("Exercise model manifest is unavailable");
        const manifest = await response.json();
        const session = await ort.InferenceSession.create(
          "/vision/classifier/skelgym.onnx",
          { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
        );
        return {
          manifest,
          async run(features) {
            const outputs = await session.run({
              features: new ort.Tensor("float32", features, [1, 32, 286]),
            });
            return outputs.logits.data;
          },
        };
      } catch (error) {
        classifierPromise = null;
        throw error;
      }
    })();
  return classifierPromise;
}
