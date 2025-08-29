import { useState } from "react";
import axios from "axios";
import VideoCapture from "./components/VideoCapture";
import { Loader2 } from "lucide-react"; // spinner icon
import './App.css'
const API = "http://localhost:5000/api/analyze";


export default function App() {
  const [mode, setMode] = useState("math");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [writeMode,setWriteMode]=useState("canvas");
  
  async function handleCapture(file) {
    setLoading(true);
    setResult("");
    try {
      const form = new FormData();
      form.append("image", file);
      form.append("mode", mode);
      const { data } = await axios.post(API, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data.result);
    } catch (err) {
      alert(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-6">
      <h1 className="text-3xl font-bold text-center mb-6">✨ MagicCam</h1>

      {/* Split screen layout: left = camera, right = results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Left - Camera Section */}
        <div>
          <label className="block mb-2 text-gray-300 font-medium">
            Mode:
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="w-full p-2 rounded-lg bg-gray-800 border border-gray-600 text-white focus:ring-2 focus:ring-green-500 outline-none"
          >
            <option value="math">Math Solver</option>
            <option value="translation">Translation</option>
            <option value="object-detection">Object Detection</option>
            <option value="gesture-recognition">Gesture recognition</option>
            <option value="sign-language">Sign Language</option>
            <option value="outfit-rating">Rate My Outfit</option>
          </select>
          

          <div className="mt-4">
            <VideoCapture onCapture={handleCapture} disabled={loading} writeMode={writeMode}/>
          </div>
          <label className="p-2 " >
            Write Mode:
            <select
              className="border-2 rounded m-2 bg-gray-900"
              value={writeMode}
              onChange={(e) => setWriteMode(e.target.value)}
            >
              <option value="canvas">Canvas Draw</option>
              <option value="air">Air Draw</option>
            </select>
          </label>
        </div>

        {/* Right - Results Section */}
        <div className="bg-gray-800 p-6 rounded-2xl shadow-lg flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold">Result</h3>
            <button
              onClick={() => setResult("")}
              disabled={loading}
              className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 disabled:bg-gray-600 text-white transition"
            >
              Clear
            </button>
          </div>

          <div className="flex-1 bg-gray-900 p-4 rounded-lg overflow-auto">
            {loading ? (
              <div className="flex items-center gap-2 text-green-400">
                <Loader2 className="animate-spin" /> Processing...
              </div>
            ) : (
              <pre className="whitespace-pre-wrap text-gray-200">
                {result || "No result yet. Capture something!"}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
