"""Conservative retrieval over a curated, citation-verified corpus.
No generative provider is enabled by default. Evidence grades are editorial,
not formal GRADE assessments. Unknown topics receive an explicit abstention.
"""

PAPERS = [
    dict(
        id="failure",
        title="Effects of resistance training performed to repetition failure or non-failure on muscular strength and hypertrophy: A systematic review and meta-analysis",
        authors="Grgic, Schoenfeld, Orazem & Sabol",
        year=2022,
        journal="Journal of Sport and Health Science",
        doi="10.1016/j.jshs.2021.01.007",
        pmid="33497853",
        type="Systematic review and meta-analysis",
        population="Healthy adults; trained and untrained samples",
        evidence="Moderate",
        summary="Failure is not necessary for strength or muscle growth. Context, workload and effort affect comparisons.",
        limitations="Definitions of failure and volume control differ across studies; individual outcomes vary.",
        url="https://pubmed.ncbi.nlm.nih.gov/33497853/",
        topics=["failure", "rir", "effort"],
    ),
    dict(
        id="split",
        title="Efficacy of Split Versus Full-Body Resistance Training on Strength and Muscle Growth: A Systematic Review With Meta-Analysis",
        authors="Ramos-Campo, Benito-Peinado, Andreu-Caravaca, Rojo-Tirado & Rubio-Arias",
        year=2024,
        journal="Journal of Strength and Conditioning Research",
        doi="10.1519/JSC.0000000000004774",
        pmid="38595233",
        type="Systematic review and meta-analysis",
        population="Healthy adults in resistance-training trials",
        evidence="Moderate",
        summary="Volume-equated comparisons show similar average strength and hypertrophy outcomes for split and full-body routines.",
        limitations="Available trials do not establish one best schedule for each individual; adherence and recovery remain relevant.",
        url="https://pubmed.ncbi.nlm.nih.gov/38595233/",
        topics=["split", "frequency", "full body", "fbeod", "schedule"],
    ),
    dict(
        id="loads",
        title="Strength and Hypertrophy Adaptations Between Low- vs. High-Load Resistance Training: A Systematic Review and Meta-analysis",
        authors="Schoenfeld, Grgic, Ogborn & Krieger",
        year=2017,
        journal="Journal of Strength and Conditioning Research",
        doi="10.1519/JSC.0000000000002200",
        pmid="28834797",
        type="Systematic review and meta-analysis",
        population="Healthy participants in trials of at least six weeks",
        evidence="Moderate",
        summary="Muscle growth occurred with different loads in sets taken to failure. Heavier loads favored maximal-strength outcomes.",
        limitations="Included loading comparisons used failure training; findings cannot define every effective effort/load combination.",
        url="https://pubmed.ncbi.nlm.nih.gov/28834797/",
        topics=[
            "rep range",
            "8-12",
            "8–12",
            "load",
            "heavy",
            "light",
            "rep ranges",
            "strength",
        ],
    ),
]
MYTHS = {
    "camera": "Camera footage cannot directly measure motor unit recruitment, internal tension, true RIR, physiological fatigue, hypertrophic stimulus or injury probability. It can support limited movement observations when visibility is adequate. No physiological inference is made by this app.",
    "video": "Video does not directly measure muscle activation, internal force or physiological fatigue. This app reports experimental geometric movement observations only.",
    "decline": "A performance decline does not identify its cause. Compare several sessions at comparable loads, effort, exercise order and rest, alongside your reported recovery. Do not change the routine automatically after one poor workout.",
    "slower": "Slower repetitions are not established here as universally superior. This small library has no directly supporting review on repetition tempo, so I cannot provide a reliable tempo prescription.",
    "slow rep": "This library has no directly verified review on repetition tempo. I cannot claim that slower repetitions always produce more growth.",
    "microtear": "Muscle damage is not a target to maximize, and soreness does not demonstrate muscle growth. This small evidence library does not yet include a directly supporting review for damage mechanisms.",
    "soreness": "Soreness is not required for progress and is not a measurement of hypertrophy. This topic needs additional directly verified sources in the research library.",
    "confusion": "Random exercise changes make progression harder to compare. Keep exercise selection consistent unless there is a reason to change it. This is a programming rule, not a claim of a universal biological optimum.",
    "emg": "EMG amplitude alone does not establish superior long-term hypertrophy. The current corpus does not include a directly supporting EMG validation paper.",
    "spot reduc": "Local exercise cannot be used here to predict local fat loss. This corpus does not cover fat-loss interventions.",
    "pump": "A pump does not directly measure long-term muscle growth. No directly supporting paper for this topic is indexed yet.",
    "more volume always": "More volume is not automatically better for an individual. This application keeps volume steady when progress and recovery are adequate; its low-volume default is a preference, not a proven universal optimum.",
    "injury": "Camera footage cannot diagnose an injury or reliably quantify injury probability. Stop exercises that produce concerning symptoms and consult a qualified clinician.",
    "pain": "I cannot diagnose pain from training logs or video. Stop a painful movement and seek qualified clinical advice for persistent or concerning symptoms.",
}


def answer(question, profile, workouts):
    q = question.lower()
    citations = []
    text = ""
    kind = "Deterministic coaching fallback"
    grade = "Insufficient evidence"
    for key, reply in MYTHS.items():
        if key in q:
            text = reply
            break
    if not text:
        scores = [(sum(word in q for word in p["topics"]), p) for p in PAPERS]
        scores.sort(key=lambda x: x[0], reverse=True)
        if scores[0][0] > 0:
            paper = scores[0][1]
            text = paper["summary"] + " " + paper["limitations"]
            citations = [paper]
            grade = paper["evidence"]
        elif any(
            x in q
            for x in [
                "progress",
                "plateau",
                "routine",
                "recover",
                "workout",
                "rest",
                "volume",
            ]
        ):
            text = f"You have {len([w for w in workouts if w.get('finished')])} completed workouts in this account. Keep exercise selection stable when performance and recovery are adequate. Log load, reps, effort and rest before considering a change. A single decline does not reveal its cause. No directly matching research source is indexed for this question."
        else:
            text = "I do not have enough directly verified evidence in this small library to answer that question reliably. Try a question about failure, rep ranges or workout splits, or consult an appropriately qualified professional."
    return dict(
        answer=text,
        mode=kind,
        evidence=grade,
        citations=citations,
        limitations="Curated retrieval and authored rules; not an unrestricted LLM or comprehensive literature review. No routine is changed automatically.",
    )
