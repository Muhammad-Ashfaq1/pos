#!/usr/bin/env swift
import AppKit
import Foundation

// Draw at the requested output dimensions, preserving the SVG's own canvas and alpha.
guard CommandLine.arguments.count == 5,
      let width = Int(CommandLine.arguments[3]), width > 0,
      let height = Int(CommandLine.arguments[4]), height > 0 else {
    fputs("usage: render-app-icon <svg> <png> <width> <height>\n", stderr)
    exit(1)
}
let svgPath = CommandLine.arguments[1]
let outPath = CommandLine.arguments[2]
guard let svg = NSImage(contentsOf: URL(fileURLWithPath: svgPath)) else {
    fputs("could not load SVG: \(svgPath)\n", stderr)
    exit(1)
}

guard let bitmap = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: width,
    pixelsHigh: height,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
) else {
    fputs("could not allocate bitmap\n", stderr)
    exit(1)
}

bitmap.size = NSSize(width: width, height: height)
NSGraphicsContext.saveGraphicsState()
guard let context = NSGraphicsContext(bitmapImageRep: bitmap) else {
    fputs("could not create graphics context\n", stderr)
    exit(1)
}
NSGraphicsContext.current = context
context.imageInterpolation = .high

let logoRect = NSRect(origin: .zero, size: bitmap.size)
context.cgContext.clear(logoRect)
svg.draw(
    in: logoRect,
    from: NSRect(origin: .zero, size: svg.size),
    operation: .sourceOver,
    fraction: 1.0,
    respectFlipped: true,
    hints: [.interpolation: NSNumber(value: NSImageInterpolation.high.rawValue)]
)

NSGraphicsContext.restoreGraphicsState()

guard let png = bitmap.representation(using: .png, properties: [:]) else {
    fputs("could not encode PNG\n", stderr)
    exit(1)
}

do {
    try png.write(to: URL(fileURLWithPath: outPath), options: .atomic)
} catch {
    fputs("could not write \(outPath): \(error)\n", stderr)
    exit(1)
}
