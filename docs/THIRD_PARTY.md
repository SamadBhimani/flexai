# Attribution and licensing

## FlexAI application

The application, catalog metadata, program logic, coaching fallback, user interface and geometric counter were independently authored for this task. No license is asserted on behalf of the user; select an application license before redistribution. Dependencies remain under their respective upstream licenses.

## Inspected repository, excluded from deliverable

[AhmedAly0/AI-Virtual-Coach](https://github.com/AhmedAly0/AI-Virtual-Coach), inspected commit `7832af67327a0f4b6332c5d1635a120c463453a6`. Its README states the license is pending. The working audit clone is outside this source deliverable; no upstream source, model weights, dataset or derived trained classifier is included. Obtain explicit appropriate permissions before adding those components. Audit observations and model archive hashes are retained in `upstream-audit.json`.

## Included MediaPipe assets

Official `@mediapipe/tasks-vision` runtime, version `0.10.22-rc.20250304`, and official `pose_landmarker_lite/float16/1` task asset. Copyright belongs to the relevant Google/MediaPipe authors. Apache-2.0 license text is included in `MEDIAPIPE-LICENSE.txt`.

- [MediaPipe source and license](https://github.com/google-ai-edge/mediapipe)
- [Official pose-landmarker documentation](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)
- [Official BlazePose GHUM 3D model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf), including model license and limitations
- [Pinned runtime distribution](https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/)
- [Official pose model asset](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task)

The setup script downloads these assets to `frontend/public/vision`. A SHA-256 inventory is in `vision-assets.json`. Running setup or installing dependencies contacts the corresponding distribution hosts. Once available locally, camera/video processing does not transmit footage to those hosts.

## Research metadata

The three curated publications retain their authorship and publisher rights; only citation metadata and short authored summaries are provided. No full-text articles or copyrighted figures are bundled.

- [Grgic et al., 2022, PMID 33497853](https://pubmed.ncbi.nlm.nih.gov/33497853/)
- [Ramos-Campo et al., 2024, PMID 38595233](https://pubmed.ncbi.nlm.nih.gov/38595233/)
- [Schoenfeld et al., 2017, PMID 28834797](https://pubmed.ncbi.nlm.nih.gov/28834797/)

Optional research search retrieves metadata from [Europe PMC](https://europepmc.org/RestfulWebService). Results are linked to original publications and are not automatically endorsed or copied into the coaching corpus.

## Core dependencies

Next.js and React use MIT licenses; TypeScript uses Apache-2.0; FastAPI, SQLAlchemy, Alembic, pytest and HTTPX use MIT licenses; Uvicorn and Starlette use BSD licenses; Argon2-CFFI uses MIT. Verify the installed dependency distributions and their transitive notices when shipping a binary or hosted product. The npm lockfile and Python version list identify the tested dependency baseline.

## Form-tracking upgrade (December 10, 2026)

Includes one MIT-licensed SkelGym exercise classifier (converted ONNX), matching preprocessing and conversion architecture, official Apache-2.0 MediaPipe Heavy in addition to Lite, and MIT ONNX Runtime Web 1.31.1. The numeric regression fixture derives from CC BY 4.0 SkelGym landmarks, attributed to Cuong Nguyen and SkelGym contributors; conversion to JSON and derived angle/logit vectors are modifications. See [FORM_MODEL_AUDIT.md](FORM_MODEL_AUDIT.md), [SKELGYM-LICENSE.txt](SKELGYM-LICENSE.txt), and [ONNXRUNTIME-LICENSE.txt](ONNXRUNTIME-LICENSE.txt). No source exercise videos are included.
