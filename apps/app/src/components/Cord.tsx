import { DashPathEffect, Path, type SkPath } from '@shopify/react-native-skia'

/** Twisted cotton cord. */
export function Cord({ path, width }: { path: SkPath; width: number }) {
  return (
    <>
      <Path path={path} style="stroke" strokeWidth={width} color="#8A7358" />
      <Path
        path={path}
        style="stroke"
        strokeWidth={width * 0.6}
        color="#D9C6A5"
      >
        <DashPathEffect intervals={[width * 1.6, width * 0.9]} />
      </Path>
    </>
  )
}
