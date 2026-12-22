import Foundation

struct Refran: Decodable, Identifiable {
  let id: String
  let refran: String
  let significado: String

  static let all: [Refran] = {
    guard let url = Bundle.main.url(forResource: "refranes", withExtension: "json"),
      let data = try? Data(contentsOf: url),
      let list = try? JSONDecoder().decode([Refran].self, from: data),
      !list.isEmpty
    else {
      preconditionFailure("refranes.json missing from bundle")
    }
    return list
  }()

  // Must pick the same saying as dailyRefran() in packages/data/index.ts.
  static func forDay(_ day: Int) -> Refran {
    all[(day * 41) % all.count]
  }

  static var today: Refran { forDay(dayNumber(.now)) }

  static func dayNumber(_ date: Date) -> Int {
    let local = Calendar(identifier: .gregorian)
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = TimeZone(secondsFromGMT: 0)!
    let parts = local.dateComponents([.year, .month, .day], from: date)
    return Int(utc.date(from: parts)!.timeIntervalSince1970 / 86_400)
  }

  var url: URL {
    var components = URLComponents()
    components.scheme = "refranes"
    components.host = ""
    components.path = "/"
    components.queryItems = [URLQueryItem(name: "id", value: id)]
    return components.url!
  }
}
