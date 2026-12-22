import SwiftUI

/// Fill with `FillStyle(eoFill: true)` so the inner figures punch through.
struct PapelPicado: Shape {
  static let topBand: CGFloat = 25
  static let bottomBand: CGFloat = 26

  func path(in rect: CGRect) -> Path {
    var p = Path()
    let fringe: CGFloat = 12
    let teeth = max(5, Int((rect.width / 24).rounded()))
    let tooth = rect.width / CGFloat(teeth)
    let valley = rect.maxY - fringe

    p.move(to: CGPoint(x: rect.minX, y: rect.minY))
    p.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
    p.addLine(to: CGPoint(x: rect.maxX, y: valley))
    for i in 0..<teeth {
      let right = rect.maxX - CGFloat(i) * tooth
      p.addLine(to: CGPoint(x: right - tooth / 2, y: rect.maxY))
      p.addLine(to: CGPoint(x: right - tooth, y: valley))
    }
    p.closeSubpath()

    let header = rect.minY + 13
    for i in 0..<teeth {
      let x = rect.minX + (CGFloat(i) + 0.5) * tooth
      if i.isMultiple(of: 2) {
        for angle in stride(from: 0.0, to: 360.0, by: 90.0) {
          let turn = CGAffineTransform(translationX: x, y: header)
            .rotated(by: angle * .pi / 180)
          p.addEllipse(in: CGRect(x: -2.2, y: -7.6, width: 4.4, height: 6.2), transform: turn)
        }
      } else {
        diamond(&p, x: x, y: header, r: 5.5)
      }
      p.addEllipse(in: CGRect(x: x - 2.8, y: valley - 5, width: 5.6, height: 5.6))
      if i > 0 {
        diamond(&p, x: x - tooth / 2, y: valley - 9, r: 3)
      }
    }
    return p
  }

  private func diamond(_ p: inout Path, x: CGFloat, y: CGFloat, r: CGFloat) {
    p.move(to: CGPoint(x: x, y: y - r))
    p.addLine(to: CGPoint(x: x + r, y: y))
    p.addLine(to: CGPoint(x: x, y: y + r))
    p.addLine(to: CGPoint(x: x - r, y: y))
    p.closeSubpath()
  }
}

struct PaperColor {
  let paper: Color
  let ink: Color

  static let deepInk = Color(red: 0.141, green: 0.106, blue: 0.184)
  static let cream = Color(red: 1, green: 0.969, blue: 0.941)

  static let all = [
    PaperColor(paper: Color(red: 0.922, green: 0, blue: 0.686), ink: .white),
    PaperColor(paper: Color(red: 0.071, green: 0.514, blue: 0.514), ink: .white),
    PaperColor(paper: Color(red: 0.961, green: 0.718, blue: 0.133), ink: deepInk),
    PaperColor(paper: Color(red: 0.478, green: 0.231, blue: 0.843), ink: .white),
    PaperColor(paper: Color(red: 0.847, green: 0.231, blue: 0.196), ink: .white),
  ]

  static func forDay(_ day: Int) -> PaperColor { all[day % all.count] }
}

/// `flat` is for tinted and clear widgets, where the system drops our colors.
struct PapelPicadoFlag: View {
  let text: String
  let color: PaperColor
  var fontSize: CGFloat = 20
  var flat = false

  var body: some View {
    Text(text)
      .font(.system(size: fontSize, weight: .heavy))
      .multilineTextAlignment(.center)
      .minimumScaleFactor(0.5)
      .foregroundStyle(flat ? Color.primary : color.ink)
      .padding(.horizontal, 10)
      .padding(.top, PapelPicado.topBand)
      .padding(.bottom, PapelPicado.bottomBand)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background {
        PapelPicado()
          .fill(color.paper.opacity(flat ? 0.25 : 1), style: FillStyle(eoFill: true))
          .shadow(color: .black.opacity(flat ? 0 : 0.18), radius: 2, y: 2)
      }
  }
}
