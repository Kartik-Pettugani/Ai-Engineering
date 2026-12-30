// Stage 1 (Baseline): Stateless helper — always returns empty prior history.
// Follow-up questions like "which language did I prefer?" fail because no earlier turns are sent.
export function createStatelessMemory() {
  return {
    getHistory: () => [],
    appendTurn: () => {},
    clear: () => {},
  };
}
