import AppIntents
import SwiftUI

struct RefranDelDiaIntent: AppIntent {
  static let title: LocalizedStringResource = "Refrán del día"
  static let description = IntentDescription("Escucha el refrán de hoy y su significado.")

  func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog & ShowsSnippetView {
    let day = Refran.dayNumber(.now)
    let refran = Refran.today
    return .result(
      value: refran.refran,
      dialog: "\(refran.refran) \(refran.significado)",
      view: PapelPicadoFlag(text: refran.refran, color: .forDay(day), fontSize: 24)
        .frame(height: 170)
        .padding()
    )
  }
}

struct AbrirRefranIntent: AppIntent {
  static let title: LocalizedStringResource = "Abrir el refrán del día"
  static let openAppWhenRun = true
  static let isDiscoverable = false

  @MainActor
  func perform() async throws -> some IntentResult {
    EnvironmentValues().openURL(Refran.today.url)
    return .result()
  }
}

struct RefranesShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: RefranDelDiaIntent(),
      phrases: [
        "Refrán del día en \(.applicationName)",
        "Dime un refrán de \(.applicationName)",
        "Refrán de hoy en \(.applicationName)",
      ],
      shortTitle: "Refrán del día",
      systemImageName: "quote.bubble.fill"
    )
  }
}
