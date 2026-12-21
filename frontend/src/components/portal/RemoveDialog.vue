<script setup>
// "Remove this demo": just this concept, or everything and the account.
import { ref, watch } from 'vue'

const props = defineProps({
  open: { type: Boolean, default: false },
  demoName: { type: String, default: '' },
  businessName: { type: String, default: '' },
  busy: { type: Boolean, default: false },
  error: { type: String, default: '' },
})
const emit = defineEmits(['close', 'confirm'])

const dialog = ref(null)
const scope = ref('demo')

watch(() => props.open, (open) => {
  if (!dialog.value) return
  if (open) {
    scope.value = props.demoName ? 'demo' : 'all'
    dialog.value.showModal()
  } else if (dialog.value.open) dialog.value.close()
})
</script>

<template>
  <dialog ref="dialog" class="remove-dialog" aria-labelledby="remove-title" @close="emit('close')" @cancel.prevent="emit('close')">
    <form method="dialog" class="p-6 sm:p-7" @submit.prevent="emit('confirm', scope)">
      <h2 id="remove-title" class="font-display text-2xl text-ink">Remove this demo?</h2>
      <p class="mt-2 text-sm text-ink-muted leading-relaxed">It's gone straight away, and you won't be asked again.</p>

      <fieldset class="mt-5 space-y-3">
        <legend class="sr-only">What to remove</legend>
        <label v-if="demoName" class="remove-option">
          <input v-model="scope" type="radio" value="demo" name="scope" />
          <span>
            <span class="block font-medium text-ink">Only this concept</span>
            <span class="block text-sm text-ink-muted">Removes “{{ demoName }}”. Anything else we made for you stays.</span>
          </span>
        </label>
        <label class="remove-option">
          <input v-model="scope" type="radio" value="all" name="scope" />
          <span>
            <span class="block font-medium text-ink">Everything, and please don't contact us again</span>
            <span class="block text-sm text-ink-muted">Removes every concept and this sign-in, and we won't contact {{ businessName || 'you' }} again.</span>
          </span>
        </label>
      </fieldset>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <div class="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" class="btn-secondary btn-sm" @click="emit('close')">Keep it</button>
        <button type="submit" class="btn-danger btn-sm" :disabled="busy">{{ busy ? 'Removing…' : 'Remove' }}</button>
      </div>
    </form>
  </dialog>
</template>
