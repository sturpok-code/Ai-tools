import { evidencePrompt } from "../review/prompts.mjs";
import { reviewEvidence, redactContacts } from "../review/review.mjs";
import { calculate } from "../calculations/calculations.mjs";
import { tasks, cleared, extract } from "../policy/policy.mjs";
export function createProcessor(env, microsoft) {
  async function screen(prompt, source, phase) {
    phase("shields");
    const scan = await microsoft.shield(prompt, source);
    return cleared(scan);
  }

  async function analyzeChunk(task, prompt, source) {
    const [, ...labels] = tasks.get(task);
    const lines = source.split("\n");
    const result = await microsoft.classify(prompt, lines);
    const choice = result.choices[0];
    if (choice.finish_reason !== "stop" || choice.message.refusal)
      throw Error();
    const parsed = JSON.parse(choice.message.content);
    if (
      !parsed ||
      Object.keys(parsed).length !== 1 ||
      !Array.isArray(parsed.items)
    )
      throw Error();
    return {
      items: extract(JSON.stringify(parsed.items), labels, lines),
      model: typeof result.model === "string" ? result.model : undefined,
    };
  }

  return async function analyze(task, source, res, phase) {
    if (tasks.get(task).length === 1) return { items: calculate(task, source) };
    if (env.MI_AI_ENABLED !== "true") throw Error();
    const prompt = evidencePrompt(task);
    const prepared = redactContacts(source);
    return reviewEvidence(
      source,
      (text) => {
        phase("model");
        return analyzeChunk(task, prompt, text);
      },
      () => res.destroyed,
      (text) => screen(prompt, text, phase),
      prepared,
    );
  };
}
