<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef } from "vue";
import { useOrdersStore } from "@/stores/orders.store";
import { ApiError } from "@/api/http";
import { useAnnouncer } from "@/composables/useAnnouncer";

type Field = "productName" | "quantity" | "dueDate";
const FIELD_ORDER: Field[] = ["productName", "quantity", "dueDate"];

const store = useOrdersStore();
const { announce } = useAnnouncer();

// Use type="text" with inputmode="numeric" to trigger mobile numeric keypads without scroll-wheel increments.
const form = reactive({ productName: "", quantity: "", dueDate: "" });
const errors = reactive<Partial<Record<Field, string>>>({});
const formError = ref<string | null>(null);
const isSubmitting = ref(false);
/** Suppress validation errors until the first submit attempt, then re-validate live on input. */
const submitted = ref(false);

const inputs = {
  productName: useTemplateRef<HTMLInputElement>("productNameInput"),
  quantity: useTemplateRef<HTMLInputElement>("quantityInput"),
  dueDate: useTemplateRef<HTMLInputElement>("dueDateInput"),
};

const hasErrors = computed(() => FIELD_ORDER.some((field) => errors[field]));

// Mirrors backend validation rules (orders.validation.js) for immediate client feedback.
function validate(): Partial<Record<Field, string>> {
  const found: Partial<Record<Field, string>> = {};

  const name = form.productName.trim();
  if (!name) found.productName = "Enter a product name.";
  else if (name.length > 200)
    found.productName = "Keep the product name under 200 characters.";

  const qty = form.quantity.trim();
  if (!qty) found.quantity = "Enter a quantity.";
  else if (!/^\d+$/.test(qty) || Number(qty) < 1)
    found.quantity = "Enter a whole number of 1 or more.";
  else if (Number(qty) > 1_000_000)
    found.quantity = "Enter a quantity of 1,000,000 or less.";

  if (!form.dueDate) found.dueDate = "Choose a due date.";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.dueDate))
    found.dueDate = "Enter a valid date.";

  return found;
}

function setErrors(next: Partial<Record<Field, string>>) {
  for (const field of FIELD_ORDER) errors[field] = next[field];
}

function onInput() {
  if (submitted.value) setErrors(validate());
  formError.value = null;
}

async function focusFirstError() {
  await nextTick();
  const first = FIELD_ORDER.find((field) => errors[field]);
  if (first) inputs[first].value?.focus();
}

async function onSubmit() {
  if (isSubmitting.value) return;
  submitted.value = true;
  formError.value = null;

  setErrors(validate());
  if (hasErrors.value) {
    await focusFirstError();
    return;
  }

  isSubmitting.value = true;
  try {
    const order = await store.createOrder({
      productName: form.productName.trim(),
      quantity: Number(form.quantity),
      dueDate: form.dueDate,
    });

    announce(
      `Order #${order.id} added: ${order.productName}, priority ${order.priorityScore}.`,
    );
    form.productName = "";
    form.quantity = "";
    form.dueDate = "";
    submitted.value = false;
    setErrors({});
    inputs.productName.value?.focus();
  } catch (err) {
    if (err instanceof ApiError && Object.keys(err.details).length > 0) {
      // Map backend 400 field-level errors directly to their corresponding inputs.
      setErrors(err.details as Partial<Record<Field, string>>);
      const known = FIELD_ORDER.some((field) => err.details[field]);
      formError.value = known ? null : err.message;
      await focusFirstError();
    } else {
      formError.value =
        err instanceof Error
          ? err.message
          : "The order could not be added. Try again.";
    }
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <form
    class="order-form"
    novalidate
    aria-labelledby="order-form-title"
    @submit.prevent="onSubmit"
  >
    <h2 id="order-form-title" class="order-form__title">New order</h2>

    <p v-if="formError" class="order-form__error" role="alert">
      {{ formError }}
    </p>

    <div class="field" :class="{ 'field--invalid': errors.productName }">
      <label for="productName">Product name</label>
      <input
        id="productName"
        ref="productNameInput"
        v-model="form.productName"
        type="text"
        autocomplete="off"
        maxlength="200"
        :aria-invalid="!!errors.productName"
        :aria-describedby="errors.productName ? 'productName-error' : undefined"
        @input="onInput"
      />
      <p v-if="errors.productName" id="productName-error" class="field__error">
        {{ errors.productName }}
      </p>
    </div>

    <div class="order-form__row">
      <div class="field" :class="{ 'field--invalid': errors.quantity }">
        <label for="quantity">Quantity</label>
        <input
          id="quantity"
          ref="quantityInput"
          v-model="form.quantity"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="!!errors.quantity"
          :aria-describedby="
            errors.quantity ? 'quantity-error' : 'quantity-hint'
          "
          @input="onInput"
        />
        <p v-if="errors.quantity" id="quantity-error" class="field__error">
          {{ errors.quantity }}
        </p>
        <p v-else id="quantity-hint" class="field__hint">Units to produce</p>
      </div>

      <div class="field" :class="{ 'field--invalid': errors.dueDate }">
        <label for="dueDate">Due date</label>
        <input
          id="dueDate"
          ref="dueDateInput"
          v-model="form.dueDate"
          type="date"
          :aria-invalid="!!errors.dueDate"
          :aria-describedby="errors.dueDate ? 'dueDate-error' : undefined"
          @input="onInput"
          @change="onInput"
        />
        <p v-if="errors.dueDate" id="dueDate-error" class="field__error">
          {{ errors.dueDate }}
        </p>
      </div>
    </div>

    <!-- Use aria-disabled instead of disabled so keyboard focus isn't dropped mid-submission. -->
    <button
      type="submit"
      class="button button--primary order-form__submit"
      :aria-disabled="isSubmitting"
    >
      {{ isSubmitting ? "Adding order…" : "Add order" }}
    </button>
  </form>
</template>

<style scoped>
.order-form {
  container-type: inline-size;
  display: grid;
  gap: 1rem;
  padding: 1.25rem;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}

.order-form__title {
  margin: 0;
  font-size: var(--text-lg);
}

.order-form__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  gap: 0.75rem;
}

.order-form__error {
  margin: 0;
  padding: 0.6rem 0.75rem;
  border-inline-start: 4px solid var(--danger);
  background: var(--danger-tint);
  color: var(--danger-strong);
}

.order-form__submit {
  justify-self: start;
}

.field {
  min-inline-size: 0; /* Allow grid tracks to shrink below default input intrinsic width */
  display: grid;
  gap: 0.3rem;
  align-content: start;
}

.field label {
  font-weight: 600;
}

.field input {
  inline-size: 100%;
  min-block-size: 2.75rem;
  padding: 0 0.75rem;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--ink);
  font: inherit;
  font-variant-numeric: tabular-nums;
}

.field input:hover {
  border-color: var(--steel);
}

.field--invalid input {
  border-color: var(--danger);
  box-shadow: inset 4px 0 0 var(--danger);
}

.field__hint,
.field__error {
  margin: 0;
  font-size: var(--text-sm);
}

.field__hint {
  color: var(--steel);
}

.field__error {
  color: var(--danger-strong);
  font-weight: 600;
}

/* Stack quantity and due date vertically when the sidebar container is narrow. */
@container (max-width: 17rem) {
  .order-form__row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
