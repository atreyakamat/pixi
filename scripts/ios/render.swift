// render.swift <in.svg> <out.png> <canvas> <mark>: draws the SVG centred on an opaque square canvas.
// iOS app icons may not have transparency, so the canvas is filled with Pixi's espresso first.
import AppKit

let a = CommandLine.arguments
guard a.count == 5, let canvas = Int(a[3]), let mark = Int(a[4]), let svg = NSImage(contentsOfFile: a[1]) else {
  fatalError("usage: render.swift in.svg out.png canvas mark")
}
let space = CGColorSpaceCreateDeviceRGB()
let ctx = CGContext(data: nil, width: canvas, height: canvas, bitsPerComponent: 8, bytesPerRow: 0, space: space,
                    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false)
NSColor(srgbRed: 0x1e / 255.0, green: 0x19 / 255.0, blue: 0x16 / 255.0, alpha: 1).setFill()
NSRect(x: 0, y: 0, width: canvas, height: canvas).fill()
let inset = (canvas - mark) / 2
svg.draw(in: NSRect(x: inset, y: inset, width: mark, height: mark))
let png = NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!
try! png.write(to: URL(fileURLWithPath: a[2]))
