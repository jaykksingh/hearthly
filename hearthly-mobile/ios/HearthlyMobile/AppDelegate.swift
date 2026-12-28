import FirebaseCore
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // GoogleService-Info.plist is copied into the app bundle per configuration by
    // the "Copy Firebase config" build phase. Skip quietly when it is absent so a
    // checkout without Firebase files still launches (push is then inert).
    if Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") != nil {
      FirebaseApp.configure()
    } else {
      NSLog("[push] GoogleService-Info.plist missing; Firebase disabled")
    }
    return true
  }
}
