const shownFor = 1600;

/**
 * The Copy buttons of a component. Each has a key, and its label says for a moment whether the text was
 * copied: a browser can refuse, and without HTTPS it has no clipboard at all.
 */
export const useCopy = () => {
  const last = ref<{ key: string; copied: boolean } | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  onBeforeUnmount(() => clearTimeout(timer));

  const copy = async (key: string, text: string) => {
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copied = false;
    }
    last.value = { key, copied };
    clearTimeout(timer);
    timer = setTimeout(() => {
      last.value = null;
    }, shownFor);
  };

  const copyLabel = (key: string, label: string) => {
    if (last.value?.key !== key) {
      return label;
    }
    return last.value.copied ? "Copied ✓" : "Copy failed";
  };

  return { copy, copyLabel };
};
