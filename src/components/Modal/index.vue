<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from "vue";
const props = defineProps<{
  modelValue: boolean;
  titleId: string;
  descriptionId?: string;
  preventClose?: boolean;
}>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();
const element = ref<HTMLDialogElement>();
let origin: HTMLElement | null = null;
watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      origin =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      element.value?.showModal();
    } else {
      element.value?.close();
      origin?.focus();
    }
  },
  { flush: "post" },
);
onBeforeUnmount(() => element.value?.close());
</script>
<template>
  <dialog
    ref="element"
    :aria-labelledby="titleId"
    :aria-describedby="descriptionId"
    @cancel.prevent="!preventClose && emit('update:modelValue', false)"
  >
    <slot />
  </dialog>
</template>
