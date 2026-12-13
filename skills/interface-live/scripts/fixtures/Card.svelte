<script>
  let { plan } = $props();
  const sample = '<div class="price">not markup</div>';
</script>

<article class="plan">
  <div class="price {plan.highlight ? 'hot' : ''}">
    <strong>{plan.price}</strong> per month
  </div>
</article>

<style>
  .price { display: flex; }
</style>
