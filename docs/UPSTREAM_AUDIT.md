# AI-Virtual-Coach audit

Audited repository: [AhmedAly0/AI-Virtual-Coach](https://github.com/AhmedAly0/AI-Virtual-Coach), commit `7832af67327a0f4b6332c5d1635a120c463453a6`, cloned before implementation. File-level SHA-256 hashes, sizes and input shapes are in `upstream-audit.json`.

## License and integration decision

No LICENSE file is supplied. The [README license section](https://github.com/AhmedAly0/AI-Virtual-Coach#license) says the license is pending and directs users to contact the authors about dataset use. Public availability does not establish redistribution permission. FlexAI does not include upstream code, weights, training data, or an adapter that loads those assets. Obtain an explicit code/model/dataset license before adding the original components. This report describes inspected interfaces; the replacement programming and pose-cycle code was independently written.

## Actual assets and interfaces

The clone contains **32 Keras archives**: two front/side recognition models, and 15 exercise-specific assessment models per view. It includes 30 assessment metadata JSON files. Recognition lives in the misspelled `src/models/exercise_reognition_models/` directory.

The recognition input is a flattened 50-frame × 37-feature sequence, or `(batch, 1850)`. The classifier output is a 15-class probability vector. Its class-index order is alphabetically sorted, distinct from the assessment system's one-based exercise IDs. The pipeline accepts a sequence shaped frames × 33 landmarks × `(x, y, z, visibility)`, together with front/side view and session metadata. Assessment uses segmented/resampled repetitions and emits five learned aspect estimates per repetition. Such scores are model outputs, not direct measurements of injury risk, muscle activation or physiological fatigue.

Actual classes (upstream spellings preserved): Bulgarian split squat; Calf raises; Deadlift; Dumbbell shoulder press; EZ Bar Curls; Hummer curls; Inclined Dumbbell Bench Press; Lateral Raises; Overhead Triceps Extension; Rows; Seated biceps curls; Shrugs; Standing Dumbbell Front Raises; Triceps Kickbacks; Weighted Sqauts.

The architecture includes MediaPipe preprocessing, recognition, exercise-specific temporal assessment models, rep segmentation, a FastAPI session endpoint, and a LangGraph/Gemini coaching module. Dependencies span TensorFlow, PyTorch, NumPy, pandas, SciPy, sklearn, OpenCV, MediaPipe and LangChain/LangGraph. Not all are needed by the FlexAI replacement.

## What was actually tested

Keras ZIP structures and configuration metadata were inspected without deserializing executable model objects. The original pipeline was launched twice. Before installing minimal dependencies, startup failed on missing NumPy. After core dependencies were installed, it failed on missing pandas before inference. A complete original inference run **did not succeed**. TensorFlow/model execution, normalization correctness and classification output validity remain unverified.

No `.task` pose assets or exercise videos are present in the clone. The exercise dataset is available by request according to the README; it was not obtained. Thus recognition accuracy, false positives, per-rep assessment accuracy, camera sensitivity, pose reliability and FPS **were not independently measured**. No synthetic result is presented as a real exercise-video evaluation.

Static assessment metadata reports a mean test MAE of **4.5185**, minimum **2.4518**, maximum **7.0125**, on a nominal 0–10 scale. These are values from upstream files, not reproduced measurements. They warrant caution about treating aspect scores as trustworthy coaching assessments. README recognition claims were not reproduced and are not FlexAI accuracy claims.

## Hardware and replacement

Core FlexAI dependencies installed and tests/build ran in this macOS ARM64 environment. M2-specific camera throughput was not measured. Heavy upstream ML dependencies were not fully installed: the machine has very limited free disk space, and the initial installation failed with “No space left on device.” No NVIDIA GPU is required by the replacement.

FlexAI serves official MediaPipe Tasks Vision WASM and BlazePose GHUM Lite assets locally. Manual selection chooses an independently authored geometric counter for elbow flexion, knee flexion, lateral raises or shoulder-press elbow motion. This is **experimental rule-based counting**, not trained automatic exercise recognition. Actual inference and rep accuracy need browser/device validation on consented, independently labeled recordings.

MediaPipe's [official model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) identifies Apache-2.0 licensing and describes relevant use and visibility limits. The runtime license is included as `MEDIAPIPE-LICENSE.txt`; [official web documentation](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web) describes its landmark API.
