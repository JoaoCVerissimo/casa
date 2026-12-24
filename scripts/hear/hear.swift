import AVFoundation
import Foundation
import Speech

/// Writes down what somebody says in a sound file, and when. Nothing leaves the computer.
@available(macOS 26.0, *)
func hear(_ path: String, _ out: String, _ locale: String) async throws {
  let t = SpeechTranscriber(locale: Locale(identifier: locale), transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
  let file = try AVAudioFile(forReading: URL(fileURLWithPath: path))
  let analyzer = SpeechAnalyzer(modules: [t])
  let long = Double(file.length) / file.processingFormat.sampleRate
  let began = Date()
  let listening = Task { () -> [[String: Any]] in
    var all: [[String: Any]] = []
    for try await r in t.results {
      for run in r.text.runs {
        let words = String(r.text[run.range].characters)
        if let time = run.audioTimeRange { all.append(["w": words, "a": (time.start.seconds * 100).rounded() / 100, "b": (time.end.seconds * 100).rounded() / 100]) }
      }
    }
    return all
  }
  if let last = try await analyzer.analyzeSequence(from: file) { try await analyzer.finalizeAndFinish(through: last) } else { await analyzer.cancelAndFinishNow() }
  let words = try await listening.value
  let data = try JSONSerialization.data(withJSONObject: ["seconds": long, "words": words])
  try data.write(to: URL(fileURLWithPath: out))
  print("\(path.split(separator: "/").last!): \(words.count) words, \(Int(long)) s in \(Int(Date().timeIntervalSince(began))) s")
}

@main struct Main {
  static func main() async {
    let a = CommandLine.arguments
    if #available(macOS 26.0, *) {
      do { try await hear(a[1], a[2], a.count > 3 ? a[3] : "en_US") } catch { print("failed:", error); exit(1) }
    }
  }
}
