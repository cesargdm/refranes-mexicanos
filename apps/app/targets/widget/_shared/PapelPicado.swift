import CoreText
import SwiftUI

/// One cut pattern from papel.json (made by scripts/papel-picado.ts).
private struct Pattern: Decodable {
  struct Box: Decodable { let x, y, w, h: CGFloat }
  let w, h: CGFloat
  let text: Box
  let path: Path

  enum CodingKeys: CodingKey { case w, h, text, path }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    w = try c.decode(CGFloat.self, forKey: .w)
    h = try c.decode(CGFloat.self, forKey: .h)
    text = try c.decode(Box.self, forKey: .text)
    path = Self.parse(try c.decode(String.self, forKey: .path))
  }

  static let all: [Pattern] = {
    guard let url = Bundle.main.url(forResource: "papel", withExtension: "json"),
      let data = try? Data(contentsOf: url),
      let list = try? JSONDecoder().decode([Pattern].self, from: data),
      !list.isEmpty
    else {
      preconditionFailure("papel.json missing from bundle")
    }
    return list
  }()

  static func fitting(_ size: CGSize) -> Pattern {
    all.min { $0.mismatch(size) < $1.mismatch(size) }!
  }

  private func mismatch(_ size: CGSize) -> CGFloat {
    abs(log(max(size.width, 1) / w)) + abs(log(max(size.height, 1) / h))
  }

  private static func parse(_ d: String) -> Path {
    var path = Path()
    let scanner = Scanner(string: d)
    func point() -> CGPoint {
      CGPoint(x: scanner.scanDouble() ?? 0, y: scanner.scanDouble() ?? 0)
    }
    while let command = scanner.scanCharacter() {
      switch command {
      case "M": path.move(to: point())
      case "L": path.addLine(to: point())
      case "Q":
        let control = point()
        path.addQuadCurve(to: point(), control: control)
      default: path.closeSubpath()
      }
    }
    return path
  }
}

/// Fill with `FillStyle(eoFill: true)` so the inner figures punch through.
struct PapelPicado: Shape {
  func path(in rect: CGRect) -> Path {
    let pattern = Pattern.fitting(rect.size)
    return pattern.path.applying(
      CGAffineTransform(translationX: rect.minX, y: rect.minY)
        .scaledBy(x: rect.width / pattern.w, y: rect.height / pattern.h))
  }
}

struct PaperColor {
  let paper: Color

  static let deepInk = Color(red: 0.141, green: 0.106, blue: 0.184)
  static let cream = Color(red: 1, green: 0.969, blue: 0.941)

  // Same order as flagPalette in src/theme/unistyles.ts.
  static let all = [
    PaperColor(paper: Color(red: 0.878, green: 0, blue: 0.576)),
    PaperColor(paper: Color(red: 0.016, green: 0.518, blue: 0.518)),
    PaperColor(paper: Color(red: 0.898, green: 0.314, blue: 0.016)),
    PaperColor(paper: Color(red: 0.510, green: 0.267, blue: 0.855)),
    PaperColor(paper: Color(red: 0.824, green: 0.157, blue: 0.157)),
  ]

  static func forDay(_ day: Int) -> PaperColor { all[day % all.count] }
}

private let stencil: String = {
  if let url = Bundle.main.url(forResource: "StardosStencil-Bold", withExtension: "ttf") {
    CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
  }
  return "StardosStencil-Bold"
}()

/// `flat` is for tinted and clear widgets, where the system drops our colors.
struct PapelPicadoFlag: View {
  let text: String
  let color: PaperColor
  var fontSize: CGFloat = 20
  var flat = false

  var body: some View {
    GeometryReader { geo in
      let pattern = Pattern.fitting(geo.size)
      let kx = geo.size.width / pattern.w
      let ky = geo.size.height / pattern.h
      let saying = Text(text)
        .font(.custom(stencil, fixedSize: fontSize))
        .multilineTextAlignment(.center)
        .minimumScaleFactor(0.4)
        .frame(width: pattern.text.w * kx, height: pattern.text.h * ky)
        .position(
          x: (pattern.text.x + pattern.text.w / 2) * kx,
          y: (pattern.text.y + pattern.text.h / 2) * ky)

      if flat {
        PapelPicado().fill(Color.primary.opacity(0.25), style: FillStyle(eoFill: true))
        saying.foregroundStyle(.primary)
      } else {
        // Light passes through tissue, so its shadow is tinted.
        cutout(saying) {
          color.paper
          Color.black.opacity(0.45)
        }
        .opacity(0.24)
        .blur(radius: 1.8)
        .offset(x: 2, y: 5)
        .accessibilityHidden(true)

        cutout(saying) {
          color.paper
          LinearGradient(
            colors: [.white.opacity(0.16), .clear, .black.opacity(0.1)],
            startPoint: .topLeading, endPoint: .bottomTrailing)
          if let paper = UIImage(named: "paper") { Image(uiImage: paper).resizable() }
          VStack(spacing: 0) {
            LinearGradient(
              colors: [.black.opacity(0.02), .black.opacity(0.2)],
              startPoint: .top, endPoint: .bottom
            )
            .frame(height: 8)
            Color.white.opacity(0.3).frame(height: 0.7)
            Spacer(minLength: 0)
          }
          PapelPicado().stroke(.white.opacity(0.28), lineWidth: 0.6)
        }
      }
    }
  }

  private func cutout(
    _ saying: some View, @ViewBuilder paper: () -> some View
  ) -> some View {
    ZStack {
      ZStack(content: paper)
        .clipShape(PapelPicado(), style: FillStyle(eoFill: true))
      saying.blendMode(.destinationOut)
    }
    .compositingGroup()
  }
}

/// Twisted cotton cord, same as src/components/Cord.tsx.
struct Cord: View {
  var flat = false

  var body: some View {
    ZStack {
      if flat {
        Color.primary.opacity(0.45)
      } else {
        Color(red: 0.541, green: 0.451, blue: 0.345)
        Line().stroke(
          Color(red: 0.851, green: 0.776, blue: 0.647),
          style: StrokeStyle(lineWidth: 1.4, dash: [3.8, 2.2]))
      }
    }
    .frame(height: flat ? 1.5 : 2.4)
  }

  private struct Line: Shape {
    func path(in rect: CGRect) -> Path {
      Path {
        $0.move(to: CGPoint(x: rect.minX, y: rect.midY))
        $0.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
      }
    }
  }
}
