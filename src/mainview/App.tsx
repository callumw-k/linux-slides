import { useState, useEffect, useCallback, useRef } from "react";
import { getElectroview } from "./rpc";
import type { SinkInput } from "../shared/rpcSchema";

type AppGroup = {
  name: string;
  inputs: SinkInput[];
};

function groupInputs(inputs: SinkInput[]): AppGroup[] {
  const map = new Map<string, SinkInput[]>();
  for (const input of inputs) {
    const existing = map.get(input.name) ?? [];
    existing.push(input);
    map.set(input.name, existing);
  }
  return Array.from(map.entries()).map(([name, inputs]) => ({ name, inputs }));
}

function groupVolume(inputs: SinkInput[]) {
  return Math.round(inputs.reduce((sum, i) => sum + i.volume, 0) / inputs.length);
}

function App() {
  const [inputs, setInputs] = useState<SinkInput[]>([]);
  const [loading, setLoading] = useState(true);
  const inputsRef = useRef<SinkInput[]>([]);
  const volumeTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const refresh = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const result = await getElectroview().rpc?.request.listSinkInputs();
      if (result) {
        const current = inputsRef.current;
        const structurallyChanged =
          result.length !== current.length ||
          result.some((r, i) => r.index !== current[i]?.index || r.name !== current[i]?.name);
        if (structurallyChanged) {
          inputsRef.current = result;
          setInputs(result);
        }
      }
    } catch (err) {
      console.error("Failed to list sink inputs:", err);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh(true);
    const handler = () => refresh(false);
    window.addEventListener("sinkInputsChanged", handler);
    return () => window.removeEventListener("sinkInputsChanged", handler);
  }, [refresh]);

  const sendVolume = (index: number, volume: number) => {
    const existing = volumeTimers.current.get(index);
    if (existing) clearTimeout(existing);
    volumeTimers.current.set(index, setTimeout(() => {
      volumeTimers.current.delete(index);
      getElectroview().rpc?.request.setSinkInputVolume({ index, volume });
    }, 50));
  };

  const setVolume = (index: number, volume: number) => {
    setInputs((prev) => {
      const next = prev.map((i) => (i.index === index ? { ...i, volume } : i));
      inputsRef.current = next;
      return next;
    });
    sendVolume(index, volume);
  };

  const setGroupVolume = (group: AppGroup, volume: number) => {
    setInputs((prev) => {
      const next = prev.map((i) => (group.inputs.some((g) => g.index === i.index) ? { ...i, volume } : i));
      inputsRef.current = next;
      return next;
    });
    group.inputs.forEach((i) => sendVolume(i.index, volume));
  };

  const toggleExpanded = (name: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  const groups = groupInputs(inputs);

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-bold">Audio Mixer</h1>
          <div className="flex gap-2">
            <button
              onClick={refresh}
              className="px-4 py-2 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors text-sm"
            >
              Refresh
            </button>
            <button
              onClick={() => getElectroview().rpc?.request.quit()}
              className="px-4 py-2 bg-red-800 rounded-lg hover:bg-red-700 transition-colors text-sm"
            >
              Quit
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-gray-400">Loading...</p>
        ) : groups.length === 0 ? (
          <p className="text-gray-400">No active audio streams.</p>
        ) : (
          <div className="space-y-4">
            {groups.map((group) => {
              const isMulti = group.inputs.length > 1;
              const isOpen = expanded.has(group.name);
              const vol = groupVolume(group.inputs);

              return (
                <div key={group.name} className="bg-gray-800 rounded-xl overflow-hidden">
                  <div className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-medium">{group.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-gray-400 tabular-nums w-10 text-right">
                          {vol}%
                        </span>
                        {isMulti && (
                          <button
                            onClick={() => toggleExpanded(group.name)}
                            className="text-gray-400 hover:text-white transition-colors text-xs px-2 py-1 bg-gray-700 rounded"
                          >
                            {isOpen ? "▲" : "▼"} {group.inputs.length}
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={vol}
                      onChange={(e) => setGroupVolume(group, parseInt(e.target.value))}
                      className="w-full accent-indigo-500"
                    />
                  </div>

                  {isMulti && isOpen && (
                    <div className="border-t border-gray-700 px-5 pb-4 pt-3 space-y-4">
                      {group.inputs.map((input) => (
                        <div key={input.index}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm text-gray-400">
                              {input.mediaName ?? `Stream ${input.index}`}
                            </span>
                            <span className="text-sm text-gray-400 tabular-nums w-10 text-right">
                              {input.volume}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={input.volume}
                            onChange={(e) => setVolume(input.index, parseInt(e.target.value))}
                            className="w-full accent-indigo-400"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
