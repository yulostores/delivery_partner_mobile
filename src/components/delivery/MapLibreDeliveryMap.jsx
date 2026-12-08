import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Camera, Map, Marker } from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { hereStyle } from "@/lib/here";
import { EASE, usePulse, useReducedMotion } from "@/motion";
import { palette } from "@/theme/tokens";

// "Finding orders near you" radar around the rider's dot (spec Flow 2, online and waiting): two
// rings grow out and fade, half a cycle apart. Stops under reduced motion (a still ring instead).
const RADAR = 120;
function RadarRing({ delay }) {
  const p = useSharedValue(0);
  useEffect(() => {
    const loop = () => {
      p.value = withRepeat(withTiming(1, { duration: 2400, easing: EASE.out, reduceMotion: ReduceMotion.Never }), -1, false, undefined, ReduceMotion.Never);
    };
    const id = setTimeout(loop, delay);
    return () => {
      clearTimeout(id);
      cancelAnimation(p);
    };
  }, [delay, p]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - p.value), transform: [{ scale: 0.15 + 0.85 * p.value }] }));
  return <Animated.View pointerEvents="none" className="absolute rounded-full border border-primary bg-primary/20" style={[{ width: RADAR, height: RADAR }, style]} />;
}
function Radar() {
  const reduced = useReducedMotion();
  if (reduced) {
    return <View pointerEvents="none" className="absolute rounded-full border border-primary/40 bg-primary/10" style={{ width: RADAR * 0.6, height: RADAR * 0.6 }} />;
  }
  return (
    <>
      <RadarRing delay={0} />
      <RadarRing delay={1200} />
    </>
  );
}

// Markers as in the prototype's maps: the rider is a blue dot in a white ring with a soft
// pulsing halo; a stop is a ring pin (white, coloured, white centre), orange for the restaurant
// and black for the customer — never the same orange as anything that means "you".
const HALO = 44;
function RiderDot() {
  const pulse = usePulse({ period: 2000, scale: 1.45, minOpacity: 0.6 });
  return (
    <View className="items-center justify-center" style={{ width: HALO * 1.5, height: HALO * 1.5 }}>
      <Animated.View
        pointerEvents="none"
        className="absolute rounded-full bg-info/15"
        style={[{ width: HALO, height: HALO }, pulse]}
      />
      <View className="size-[22px] items-center justify-center rounded-full bg-white" style={{ elevation: 2 }}>
        <View className="size-[15px] rounded-full bg-info" />
      </View>
    </View>
  );
}

function StopPin({ color }) {
  return (
    <View className="size-8 items-center justify-center rounded-full bg-white" style={{ elevation: 3 }}>
      <View className="size-[22px] items-center justify-center rounded-full" style={{ backgroundColor: color }}>
        <View className="size-2 rounded-full bg-white" />
      </View>
    </View>
  );
}

// The live map on the pickup/drop-off navigation screen (NavigationScreen.jsx). Loaded only through
// DeliveryMap.native.jsx, once MapLibre's native code is confirmed in the binary — never import it directly.
// Split into .native/.web (see DeliveryMap.web.jsx) because
// @maplibre/maplibre-react-native has no web implementation at all — a plain
// `import` of it on web throws a fatal, uncaught exception the instant the
// module loads. Metro's platform-extension resolution means web never
// evaluates this file's imports in the first place.
//
// Watches the partner's own position independently of the server-reporting
// loop in src/lib/locationPings.js (every 15s or 50 m), so the on-screen dot
// moves every few seconds.
// `pickup` (optional) adds the restaurant as a second pin — the order offer screen shows the whole
// trip (rider → restaurant → customer) so the rider can judge it before accepting.
// `radar`: pulse around the rider's dot (Home, online and waiting). `recenterKey`: change it to
// fly back to the rider (Home's locate button). `bottomInset`: px covered by a sheet at the
// bottom, kept clear when fitting the pins (the order offer). `onLocation([lng, lat])`: every fix
// from the same watch, so a screen can show the live distance without a second GPS watch.
export default function DeliveryMap({ destination, destinationKind = "customer", pickup, radar = false, recenterKey = 0, bottomInset = 0, onLocation }) {
  const onLocationRef = useRef(onLocation);
  onLocationRef.current = onLocation;
  const cameraRef = useRef(null);
  const [myLocation, setMyLocation] = useState(null);

  useEffect(() => {
    let subscription;
    let cancelled = false;

    (async () => {
      // Never prompts: asking is locationPings.js's job, on "Go online". Not granted yet (the rider allows it later, from the Home banner, the "Go online" prompt
      // or Android settings): keep checking every 2 s and start the watch the moment it is.
      // Checking only once on mount left Home's map on its default centre for the whole session.
      for (;;) {
        if (cancelled) return;
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === "granted") break;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      if (cancelled) return;
      const watcher = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: 4000, distanceInterval: 10 },
        ({ coords }) => {
          if (cancelled) return;
          const point = [coords.longitude, coords.latitude];
          setMyLocation(point);
          onLocationRef.current?.(point);
        },
      );
      // Left the screen while the watch was starting: stop it now, or it runs on (GPS on,
      // updating a map that no longer exists) until the app is killed.
      if (cancelled) watcher.remove();
      else subscription = watcher;
    })().catch(() => {});

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  // No destination (Home's map): centre on the rider once, when the first fix arrives —
  // initialViewState only applies on mount, before any fix exists. Only once, so the rider can
  // pan around without the map snapping back every few seconds.
  const centredOnMeRef = useRef(false);
  useEffect(() => {
    if (destination || pickup || !myLocation || centredOnMeRef.current) return;
    centredOnMeRef.current = true;
    cameraRef.current?.easeTo({ center: myLocation, zoom: 14, duration: 500 });
  }, [destination, pickup, myLocation]);

  // Locate button: fly back to the rider (skipped on mount, where the first fix does it).
  const lastRecenterRef = useRef(recenterKey);
  useEffect(() => {
    if (recenterKey === lastRecenterRef.current) return;
    lastRecenterRef.current = recenterKey;
    if (myLocation) cameraRef.current?.easeTo({ center: myLocation, zoom: 15, duration: 500 });
  }, [recenterKey, myLocation]);

  // Fit both pins in view once both are known; falls back to centering on
  // whichever one is available so the map never renders with an undefined
  // camera even before the first location fix comes in.
  // With a pickup too, all three (rider, restaurant, customer) — or just the two pins until the
  // rider's own fix arrives.
  useEffect(() => {
    const points = [pickup, destination, myLocation].filter(Boolean);
    if (!destination || points.length < 2) return;
    const lngs = points.map((p) => p[0]);
    const lats = points.map((p) => p[1]);
    cameraRef.current?.fitBounds(
      [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)],
      { padding: { top: 60, right: 60, bottom: 60 + bottomInset, left: 60 }, duration: 500 },
    );
  }, [destination, pickup, myLocation, bottomInset]);

  return (
    <Map style={{ flex: 1 }} mapStyle={hereStyle()}>
      <Camera
        ref={cameraRef}
        initialViewState={{
          center: pickup ?? destination ?? myLocation ?? [77.5946, 12.9716],
          zoom: 13,
        }}
      />

      {pickup && (
        <Marker lngLat={pickup} anchor="center">
          <StopPin color={palette.orange} />
        </Marker>
      )}

      {destination && (
        <Marker lngLat={destination} anchor="center">
          <StopPin color={destinationKind === "restaurant" ? palette.orange : palette.ink} />
        </Marker>
      )}

      {/* Last, so the rider sits above the pins when they overlap. */}
      {myLocation && (
        <Marker lngLat={myLocation} anchor="center">
          <View className="items-center justify-center" style={radar ? { width: RADAR, height: RADAR } : undefined}>
            {radar && <Radar />}
            <RiderDot />
          </View>
        </Marker>
      )}
    </Map>
  );
}
