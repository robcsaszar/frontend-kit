<template>
  <article class="plan">
    <div class="price" :class="{ hot: plan.highlight }">
      <strong>{{ plan.price }}</strong> per month
    </div>
  </article>
</template>

<script setup>
defineProps(['plan']);
</script>
