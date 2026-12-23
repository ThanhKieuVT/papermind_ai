/** Small offline spelling help for research-topic queries (OpenAlex does not correct typos). */

const VOCAB = `
computer science vision learning machine deep reinforcement artificial intelligence neural networks network
natural language processing speech recognition robotics robot autonomous systems control optimization
data mining databases database information retrieval recommender graph graphs knowledge representation
reasoning planning multimodal generative models model diffusion transformer transformers large language llm
medical imaging image analysis segmentation detection tracking video pattern signal biomedical health
bioinformatics computational biology genomics neuroscience brain decoding cognitive human interaction
interface interfaces visualization graphics rendering geometry security privacy cryptography blockchain
software engineering programming languages compilers verification formal methods testing distributed
parallel cloud edge computing high performance quantum theory algorithms complexity theoretical
statistics statistical probabilistic bayesian causal inference econometrics economics finance financial
education educational chemistry physics materials mechanical electrical electronic engineering civil
environmental climate energy sustainable remote sensing earth observation geospatial agriculture
mathematics applied fairness explainable interpretable trustworthy safety ethics federated self supervised
representation few shot transfer continual meta adversarial robustness efficient embedded wireless
communication communications internet things iot sensor sensors networks mobile ubiquitous semantic web
social media text mining sentiment translation dialogue question answering summarization retrieval augmented
3d point cloud scene understanding pose estimation face facial action recognition autonomous driving
`.split(/\s+/).filter(Boolean);
const WORDS = new Set(VOCAB);

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length]!;
}

/** Returns a corrected query when some words look misspelled, otherwise null. */
export function suggestTopic(query: string): string | null {
  let changed = false;
  const out = query.trim().split(/\s+/).map((word) => {
    const w = word.toLowerCase();
    if (w.length < 4 || WORDS.has(w) || /\d/.test(w)) return word;
    let best: string | null = null;
    let bestD = 3;
    for (const v of VOCAB) {
      const d = distance(w, v);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    const limit = w.length <= 5 ? 1 : 2;
    if (best && bestD <= limit) {
      changed = true;
      return best;
    }
    return word;
  });
  return changed ? out.join(" ") : null;
}
