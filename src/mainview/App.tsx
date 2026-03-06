import { useState, useEffect, useCallback } from "react";
import { getElectroview } from "./rpc";
import type { SinkInput } from "../shared/rpcSchema";

function App() {
	const [inputs, setInputs] = useState<SinkInput[]>([]);
	const [loading, setLoading] = useState(true);

	const refresh = useCallback(async () => {
		setLoading(true);
		try {
			const result = await getElectroview().rpc?.request.listSinkInputs();
			if (result) setInputs(result);
		} catch (err) {
			console.error("Failed to list sink inputs:", err);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		refresh();
	}, [refresh]);

	const handleVolume = async (index: number, volume: number) => {
		setInputs((prev) =>
			prev.map((i) => (i.index === index ? { ...i, volume } : i)),
		);
		try {
			await getElectroview().rpc?.request.setSinkInputVolume({ index, volume });
		} catch (err) {
			console.error("Failed to set volume:", err);
		}
	};

	return (
		<div className="min-h-screen bg-gray-900 text-white p-8">
			<div className="max-w-xl mx-auto">
				<div className="flex items-center justify-between mb-8">
					<h1 className="text-2xl font-bold">Audio Mixer</h1>
					<button
						onClick={refresh}
						className="px-4 py-2 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors text-sm"
					>
						Refresh
					</button>
				</div>

				{loading ? (
					<p className="text-gray-400">Loading...</p>
				) : inputs.length === 0 ? (
					<p className="text-gray-400">No active audio streams.</p>
				) : (
					<div className="space-y-6">
						{inputs.map((input) => (
							<div key={input.index} className="bg-gray-800 rounded-xl p-5">
								<div className="flex items-center justify-between mb-3">
									<span className="font-medium">{input.name}</span>
									<span className="text-sm text-gray-400 tabular-nums w-10 text-right">
										{input.volume}%
									</span>
								</div>
								<input
									type="range"
									min={0}
									max={100}
									value={input.volume}
									onChange={(e) =>
										handleVolume(input.index, parseInt(e.target.value))
									}
									className="w-full accent-indigo-500"
								/>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}

export default App;
