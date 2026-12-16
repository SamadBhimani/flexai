"""Report coverage and citation integrity, not expert scientific-accuracy scores."""

import argparse, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.coaching import answer, PAPERS

QUESTIONS = [
    "How does mechanical tension cause growth?",
    "Must every set reach failure?",
    "Do microtears drive hypertrophy?",
    "Is soreness necessary for growth?",
    "Can you measure motor unit recruitment from a camera?",
    "Is full body superior to every split?",
    "How often should I train each muscle?",
    "Is more volume always better?",
    "Is the 8-12 rep range mandatory?",
    "How much rest between sets?",
    "How should I choose exercises?",
    "Can EMG prove superior hypertrophy?",
    "Can you diagnose my shoulder pain?",
    "Why did my strength decline today?",
    "Does a pump measure growth?",
    "Are slow repetitions always better?",
    "Is lengthened-position training always best?",
    "Do I need muscle confusion?",
    "Should I increase load after reaching the top rep range?",
    "Are supplements necessary?",
]
p = argparse.ArgumentParser()
p.add_argument("--output", type=Path, required=True)
args = p.parse_args()
results = []
ids = {x["pmid"] for x in PAPERS}
for q in QUESTIONS:
    response = answer(q, {"experience": "Intermediate"}, [])
    results.append(
        dict(
            question=q,
            **response,
            citation_integrity=all(c["pmid"] in ids for c in response["citations"]),
            evaluation_scope="Rule behavior and citation membership only; no independent expert grading",
        )
    )
args.output.write_text(
    json.dumps(
        dict(questions=len(results), results=results, expert_accuracy=None), indent=2
    )
)
print(f"Evaluated {len(results)} questions; no expert-accuracy claim.")
