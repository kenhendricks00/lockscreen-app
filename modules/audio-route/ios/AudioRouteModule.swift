import AVFoundation
import ExpoModulesCore

public class AudioRouteModule: Module {
  // Wired headphones and Bluetooth audio. CarPlay reports as .carAudio, so it's
  // left out; a plain Bluetooth car stereo looks the same as headphones to iOS.
  private static let headphonePorts: Set<AVAudioSession.Port> = [
    .headphones, .bluetoothA2DP, .bluetoothLE, .bluetoothHFP,
  ]

  private let synthesizer = AVSpeechSynthesizer()
  private var routeObserver: NSObjectProtocol?

  private static func usesHeadphones(_ route: AVAudioSessionRouteDescription) -> Bool {
    route.outputs.contains { headphonePorts.contains($0.portType) }
  }

  public func definition() -> ModuleDefinition {
    Name("AudioRoute")

    OnCreate {
      let session = AVAudioSession.sharedInstance()
      self.routeObserver = NotificationCenter.default.addObserver(
        forName: AVAudioSession.routeChangeNotification, object: session, queue: .main
      ) { [weak self] notification in
        guard let previous = notification.userInfo?[AVAudioSessionRouteChangePreviousRouteKey]
          as? AVAudioSessionRouteDescription,
          Self.usesHeadphones(previous), !Self.usesHeadphones(session.currentRoute)
        else { return }

        // Also discard queued notifications so they can't continue on the speaker.
        self?.synthesizer.stopSpeaking(at: .immediate)
      }
    }

    OnDestroy {
      if let observer = self.routeObserver {
        NotificationCenter.default.removeObserver(observer)
      }
      self.synthesizer.stopSpeaking(at: .immediate)
    }

    Function("isHeadphonesConnected") { () -> Bool in
      Self.usesHeadphones(AVAudioSession.sharedInstance().currentRoute)
    }

    AsyncFunction("speak") { (lines: [String], requireHeadphones: Bool, rate: Double, preview: Bool) in
      // The route may have changed while JS was configuring the audio session.
      if requireHeadphones && !Self.usesHeadphones(AVAudioSession.sharedInstance().currentRoute) {
        return
      }
      if preview {
        self.synthesizer.stopSpeaking(at: .immediate)
      }
      for line in lines {
        let utterance = AVSpeechUtterance(string: line)
        utterance.rate = Float(rate) * AVSpeechUtteranceDefaultSpeechRate
        self.synthesizer.speak(utterance)
      }
    }.runOnQueue(.main)
  }
}
