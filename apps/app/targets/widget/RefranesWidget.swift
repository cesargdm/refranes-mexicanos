import AppIntents
import SwiftUI
import WidgetKit

struct RefranEntry: TimelineEntry {
  let date: Date
  let day: Int
  let refran: Refran
}

/// Extra sayings revealed today with the "Otro" button; resets at midnight.
enum Extra {
  private static let dayKey = "extra-day"
  private static let countKey = "extra-count"

  static func count(on day: Int) -> Int {
    let defaults = UserDefaults.standard
    return defaults.integer(forKey: dayKey) == day ? defaults.integer(forKey: countKey) : 0
  }

  static func advance() {
    let day = Refran.dayNumber(.now)
    let next = count(on: day) + 1
    UserDefaults.standard.set(day, forKey: dayKey)
    UserDefaults.standard.set(next, forKey: countKey)
  }
}

struct OtroRefranIntent: AppIntent {
  static let title: LocalizedStringResource = "Otro refrán"
  static let isDiscoverable = false

  func perform() async throws -> some IntentResult {
    Extra.advance()
    return .result()
  }
}

struct RefranProvider: TimelineProvider {
  private func entry(at date: Date) -> RefranEntry {
    let day = Refran.dayNumber(date)
    let extra = Extra.count(on: day)
    return RefranEntry(date: date, day: day + extra, refran: .forDay(day + extra * 17))
  }

  func placeholder(in context: Context) -> RefranEntry { entry(at: .now) }

  func getSnapshot(in context: Context, completion: @escaping (RefranEntry) -> Void) {
    completion(entry(at: .now))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<RefranEntry>) -> Void) {
    let calendar = Calendar.current
    let midnight = calendar.startOfDay(for: .now)
    let nextDays = (1...7).compactMap { calendar.date(byAdding: .day, value: $0, to: midnight) }
    completion(Timeline(entries: ([.now] + nextDays).map(entry), policy: .atEnd))
  }
}

struct RefranWidgetView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var renderingMode
  @Environment(\.colorScheme) private var colorScheme
  let entry: RefranEntry

  private var flat: Bool { renderingMode != .fullColor }

  var body: some View {
    content
      .widgetURL(entry.refran.url)
      .containerBackground(for: .widget) {
        colorScheme == .dark ? PaperColor.deepInk : PaperColor.cream
      }
  }

  @ViewBuilder private var content: some View {
    switch family {
    case .accessoryRectangular:
      Text(entry.refran.refran)
        .font(.system(size: 15, weight: .semibold))
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    case .systemLarge:
      VStack(spacing: 14) {
        flag(fontSize: 28)
        Text(entry.refran.significado)
          .font(.system(size: 15, weight: .medium))
          .minimumScaleFactor(0.7)
          .foregroundStyle(.primary)
          .multilineTextAlignment(.center)
          .padding(.horizontal, 18)
        otro
      }
      .padding(.bottom, 14)
    case .systemMedium:
      flag(fontSize: 24, trailing: 50)
        .overlay(alignment: .trailing) { otro.padding(.trailing, 12) }
        .padding(.bottom, 10)
    default:
      flag(fontSize: 18).padding(.bottom, 10)
    }
  }

  private func flag(fontSize: CGFloat, trailing: CGFloat = 12) -> some View {
    VStack(spacing: 0) {
      Rectangle()
        .fill(.primary.opacity(0.45))
        .frame(height: 1.5)
      PapelPicadoFlag(
        text: entry.refran.refran,
        color: .forDay(entry.day),
        fontSize: fontSize,
        flat: flat
      )
      .padding(.leading, 12)
      .padding(.trailing, trailing)
    }
    .padding(.top, 14)
  }

  private var otro: some View {
    Button(intent: OtroRefranIntent()) {
      Label("Otro refrán", systemImage: "arrow.clockwise")
        .font(.system(size: 14, weight: .bold))
        .labelStyle(OtroLabelStyle(iconOnly: family == .systemMedium))
    }
    .buttonStyle(.plain)
  }
}

struct OtroLabelStyle: LabelStyle {
  let iconOnly: Bool

  func makeBody(configuration: Configuration) -> some View {
    HStack(spacing: 6) {
      configuration.icon
      if !iconOnly { configuration.title }
    }
    .padding(.horizontal, iconOnly ? 8 : 14)
    .padding(.vertical, 8)
    .background(.primary.opacity(0.1), in: Capsule())
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("Otro refrán")
  }
}

struct RefranWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "RefranDelDia", provider: RefranProvider()) { entry in
      RefranWidgetView(entry: entry)
    }
    .configurationDisplayName("Refrán del día")
    .description("Un refrán nuevo cada día en papel picado.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    .contentMarginsDisabled()
  }
}

@available(iOS 18.0, *)
struct RefranControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "AbrirRefran") {
      ControlWidgetButton(action: AbrirRefranIntent()) {
        Label("Refrán del día", systemImage: "quote.bubble.fill")
      }
    }
    .displayName("Refrán del día")
  }
}

@main
struct RefranesWidgets: WidgetBundle {
  var body: some Widget {
    RefranWidget()
    if #available(iOS 18.0, *) {
      RefranControl()
    }
  }
}
