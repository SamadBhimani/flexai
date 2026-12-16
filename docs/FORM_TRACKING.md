# FlexAI form tracking · December 10, 2026

This update supersedes the former manual-only geometric counter. Other training, account, programming and analytics workflows are unchanged.

## Implemented

- Live camera and local MP4/MOV analysis share one pose pipeline. Each frame is estimated once; its landmarks feed skeleton rendering, joint measurements and optional classification.
- Local MediaPipe Lite handles manual selection; Heavy matches the pretrained classifier's pose-extraction family. Models are cached across start/stop and screen navigation. No paid API, training job or video upload is used.
- SkelGym Transformer T1.27/seed42 provides genuine learned 22-class recognition suggestions. A separate confirmed exercise selection determines analysis. Suggestions do not silently change the movement or prescribe a variation.
- Personalized calibration records visible range and a consistent body side. Counting requires a return through both calibrated end zones. Occlusion, multiple people, timestamps going backwards and long frame gaps interrupt the cycle rather than joining unrelated movement halves. Calibration motions are excluded. Uploaded clips calibrate automatically, then reuse cached poses from the start to count repetitions without another user action.
- Overlay readouts, measured joint angles, per-rep projected ROM/duration, camera recommendations, comparative written cues, post-set summaries and consent-based saving are implemented. Saved history retains existing records and supports versioned new observations.

## Coverage

86 selectable variations have calibrated movement rules across presses (flat/incline/decline and shoulder), chest/rear-delt flyes, pulldowns/pull-ups, rows, curls, hammer curls, triceps extensions/dips, squats/leg presses, deadlifts/hinges, leg curls/extensions, standing/seated calf raises and visible torso/hip abdominal movements. Machine and bench occlusion can make any movement unusable. This is implementation coverage, not a claim that every variation has been validated on labeled gym footage.

Joint signals are explicit in `frontend/components/analysis/exercises.mjs`: elbow, shoulder, knee, hip, ankle or projected shoulder sweep. Chest flyes need an oblique view and remain particularly sensitive to depth/perspective. Crunch measurements describe visible torso/hip cycles, not isolated spinal flexion or abdominal activation.

Wrist curls, wrist extensions and hip adduction have no analysis rules. The classifier can name hip thrusts, planks and Russian twists, but these have no rep/form analysis rule. Unsupported selections are labeled and cannot start an analysis. New movement rules must be added explicitly; unknown catalog roles do not inherit support.

## What feedback means

There are no form grades, injury-risk estimates, muscular-effort scores or universal depth/lockout prescriptions. Anatomy, mobility, stance and intended variation change the interpretation of a projected angle. Calibration provides a personal reference, not proof of correct form. Comparative cues flag sustained upper-arm drift (strict curl/extension variations), torso changes (squats/hinges/leg curls), bilateral differences in a chosen frontal view, and later-set changes in measured ROM or timing. They ask users to review whether changes were intentional.

The 15° comparative tolerance, 0.5 s dwell, minimum measurable ranges, endpoint hysteresis and temporal filters are engineering heuristics for noise rejection. They are not validated biomechanical safety limits. A camera cannot verify spinal segments, pain, muscle activation, bracing, equipment forces or safe loading. Camera view is chosen by the user, not certified by the system. A single calibrated side remains fixed to prevent side-switching from inventing reps.

Classifier output is softmax probability, explicitly labeled as uncalibrated and unrelated to form quality. Recognition requires a visible moving full-body sequence, one person, a 0.75 probability/0.20 margin abstention gate, and three consecutive agreeing windows. Those thresholds are conservative product policy, not a published accuracy guarantee. Unknown activities can still fool a closed-set classifier. Manual selection remains available when it abstains.

ROM is recorded as an observation rather than translated into a universal pass/fail depth. Published ROM research compares specific exercises and outcomes; it does not validate a camera-based safe-angle rule. See [Schoenfeld & Grgic (2020), systematic review](https://pubmed.ncbi.nlm.nih.gov/32030125/). No paper text or figures are redistributed.

## Model and preprocessing

- Checkpoint: `full_retrain/packages/T1.27/seed42/best_checkpoint.pt`
- Hugging Face revision: `efec96b20e461c9c36a6efbe3268df4e9fd01c05`
- Original checkpoint SHA-256: `4913918eef55b9fb7e832a595112852f925b3edde95a807d48f9eb8446f49f5f`
- ONNX: 1,338,700 bytes, 32 frames × 286 triplet angles, 22 logits. Training mean/std are embedded in the graph. `manifest.json` contains the converted checksum and exact label order.
- Match the original 13 image-coordinate landmarks, all ordered combinations of three, vertex at the middle index, radians, and denominator epsilon `1e-7`. Image-coordinate xyz is used for this checkpoint; world coordinates must not be substituted.
- Runtime recognition windows resample recent observed features to a nominal 30 Hz. Low frame rate, missing joints and stationary scenes abstain. Real-world camera performance is not benchmarked.

To recreate the already bundled model (conversion only): install `torch`, `onnx`, `onnxruntime`, and NumPy in a separate tools environment. Download `best_checkpoint.pt`, `normalization.npz`, `config.json`, and `provenance.json` from the pinned package above into one folder, verify the checkpoint hash, then run:

```sh
python scripts/export-exercise-model.py /path/to/pinned/package
```

No converter packages are required by the application backend. After `npm ci` in `frontend`, `node scripts/setup-vision.mjs` prepares the pinned local runtimes and pose models. Existing assets are reused. Model hashes are recorded in `docs/vision-assets.json`.

## Targeted verification

- 43 JavaScript tests: geometry, calibrated flexion/extension/small-ankle cycles, partial/static movement rejection, visibility gaps, time discontinuities, multiple people, unsupported rules, classifier abstention, preprocessing parity and an actual recorded curl clip (one complete measured cycle).
- Six targeted API tests: legacy analysis, catalog, consent/history persistence, versioned extra exercise support and invalid metadata rejection. No existing user data was used.
- PyTorch → ONNX maximum logit error: `9.54e-7` on the conversion check. Browser WASM output differed from local ONNX by `2.33e-6` on an actual recorded curl window; its highest class was barbell biceps curl. Other windows of that clip were ambiguous, reinforcing the abstention policy rather than establishing accuracy.
- Browser: actual Lite and Heavy models each returned 33 landmarks from the official sample image; cached-session identity checked. Actual MP4 ingestion/decoding/pose processing ran on an explicitly static negative fixture: calibration rejected the lack of motion and counted zero reps. Manual selection, unsupported handling, recognition toggle and mobile presentation were inspected.
- Personal webcam capture and broad labeled gym/equipment accuracy benchmarking were not performed. Temporary QA routes/media are removed from the shipped application.

## Licenses and sources

See [FORM_MODEL_AUDIT.md](FORM_MODEL_AUDIT.md) for all five requested resources, selection rationale and source links; [SKELGYM-LICENSE.txt](SKELGYM-LICENSE.txt), [ONNXRUNTIME-LICENSE.txt](ONNXRUNTIME-LICENSE.txt) and [MEDIAPIPE-LICENSE.txt](MEDIAPIPE-LICENSE.txt) retain notices.

## AI Coach set feedback and upload

AI Coach now includes Live camera / Upload footage controls. Both sources use the same analysis engine. End a set to open feedback with an observed finding and an actionable next-set focus. Advice covers recorded range/tempo changes, sustained upper-arm or torso changes, bilateral differences, and tracking quality. Unreliable/no-rep sets receive recording guidance rather than invented form corrections. Coaching is bounded and saved alongside measurements; older saved reviews remain readable. Source switching clears unsaved measurements and releases the previous media source.

Verification: 43 JavaScript tests and six targeted API tests passed, including structured advice, uncertainty handling and saved-feedback round trips. The production build passed. Browser verification covered upload directly inside AI Coach, actual MP4 pose processing, automatic navigation to set feedback and clearing the previous set when switching sources.

AI Coach also displays an always-visible drag-and-drop footage area, with a keyboard-accessible Choose video button. Both paths validate one nonempty MP4/MOV up to 150 MB, switch to video mode, and clear previous measurements. Clip duration remains capped at ten minutes. File selection and responsive layout were browser-verified; native OS drag delivery was not automated.

Set feedback uses plain words with “What I saw” and “What to do.” Four or more reliably tracked reps, the recommended view, and no flagged changes allow “Perfect form — visible checks,” explicitly limited to the checks available from that camera view. Short sets, unclear tracking, unsupported rules, wrong views and observed changes do not receive that label. Two targeted tests cover the positive-label gate and plain-language corrections.

Uploaded video completion now automatically finalizes calibration and counts the cached pose sequence. No Use observed range click or second pose inference is needed. Ending a video early analyzes the processed portion. Failed calibration still produces recording feedback; visible issues can be reported even without a completed rep, but obscured movement is not guessed. Browser-tested on a static negative MP4: automatic completion, 100% progress and actionable feedback. Recorded curl landmarks automatically produced one complete rep in a targeted integration test. Static, empty and fully obscured sequences returned feedback without invented counts.

Fixed a coaching fallback bug: minor visibility warnings no longer suppress measured movement feedback when no other issue is flagged. Available rep count, typical projected range and time appear before the recording warning. A 9/129 unclear-frame regression case is covered. The supplied six-second dumbbell-curl MOV was browser-tested locally: automatic completion worked, but no complete reps were reliably counted in that run. The no-rep message now distinguishes visible joint movement from missing complete tracking, without treating that as bad form. No uploaded footage is bundled or saved to the account.
