import { createContext, forwardRef, useCallback, useContext, useEffect, useImperativeHandle, useRef } from "react";
import { Keyboard, KeyboardAvoidingView, ScrollView } from "react-native";

import { cn } from "@/lib/utils";

// Keeps the field being typed in visible above the keyboard.
//
// Android builds are edge-to-edge (Expo 58), so the window no longer shrinks when the keyboard
// opens: without help the keyboard simply covers the lower half of a form. Two pieces fix that:
//
//   <KeyboardAware>            – lifts its contents (scroll area + pinned CTA) above the keyboard;
//                                "padding" on both platforms (it measures, so it never adds space
//                                twice if a window does resize).
//   <KeyboardScrollView>       – a ScrollView that scrolls the focused <Input> into view when the
//                                keyboard opens, when focus moves to another field, and when the
//                                scroll area shrinks. <Input> registers itself through context, so
//                                screens don't wire anything up.
//
//   <Screen edges={["top", "bottom"]}>
//     <KeyboardAware>
//       <AppBar … />
//       <KeyboardScrollView contentContainerClassName="…">…fields…</KeyboardScrollView>
//       <View>…CTA…</View>
//     </KeyboardAware>
//   </Screen>

const GAP = 24; // space kept between the field and the keyboard / bottom of the scroll area

const KeyboardScrollContext = createContext(null);

// Used by <Input>: call onFocus(boxRef) when the field gains focus and onBlur(boxRef) when it loses it.
export function useKeyboardScroll() {
  return useContext(KeyboardScrollContext);
}

export function KeyboardAware({ className, children, ...props }) {
  return (
    <KeyboardAvoidingView className={cn("flex-1", className)} behavior="padding" {...props}>
      {children}
    </KeyboardAvoidingView>
  );
}

export const KeyboardScrollView = forwardRef(function KeyboardScrollView(
  { children, onScroll, onLayout, className, keyboardShouldPersistTaps = "handled", ...props },
  ref,
) {
  const scrollRef = useRef(null);
  const scrollY = useRef(0);
  const keyboardTop = useRef(null); // window y of the keyboard's top edge while it is open
  const focused = useRef(null); // box of the focused <Input> inside this scroll view
  const timer = useRef(null);

  useImperativeHandle(ref, () => scrollRef.current);

  const reveal = useCallback((delay = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const box = focused.current;
      const scroll = scrollRef.current;
      if (!box || !scroll || keyboardTop.current == null) return;
      scroll.measureInWindow((_sx, svTop, _sw, svHeight) => {
        box.measureInWindow((_x, y, _w, h) => {
          if (h === 0 && y === 0) return; // not laid out
          const bottomLimit = Math.min(svTop + svHeight, keyboardTop.current) - GAP;
          const topLimit = svTop + 8;
          let delta = 0;
          if (y + h > bottomLimit) delta = y + h - bottomLimit;
          if (y - delta < topLimit) delta = y - topLimit; // a tall field: keep its top in view
          if (Math.abs(delta) < 1) return;
          scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
        });
      });
    }, delay);
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      // Wait for <KeyboardAware> to shrink the layout before measuring.
      reveal(120);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      keyboardTop.current = null;
    });
    if (Keyboard.isVisible()) {
      const m = Keyboard.metrics();
      if (m) keyboardTop.current = m.screenY;
    }
    return () => {
      show.remove();
      hide.remove();
      clearTimeout(timer.current);
    };
  }, [reveal]);

  const context = useRef({
    onFocus: (box) => {
      focused.current = box;
      reveal(60);
    },
    onBlur: (box) => {
      if (focused.current === box) focused.current = null;
    },
  }).current;

  return (
    <KeyboardScrollContext.Provider value={context}>
      <ScrollView
        ref={scrollRef}
        className={cn("flex-1", className)}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        scrollEventThrottle={16}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
          onScroll?.(e);
        }}
        onLayout={(e) => {
          // The scroll area shrank (keyboard opened, CTA moved up): re-check the focused field.
          if (focused.current) reveal(0);
          onLayout?.(e);
        }}
        {...props}
      >
        {children}
      </ScrollView>
    </KeyboardScrollContext.Provider>
  );
});

export default KeyboardScrollView;
