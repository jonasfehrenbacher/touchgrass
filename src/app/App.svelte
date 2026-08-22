<script lang="ts">
  import { formatLocalTime } from '../core/time';

  const defaultStartTime = formatLocalTime(new Date());
</script>

<main class="setup">
  <section class="setup__panel" aria-labelledby="setup-title">
    <p class="setup__eyebrow">touchgrass</p>
    <h1 id="setup-title" class="setup__title">Start your workday</h1>
    <dl class="setup__defaults">
      <div class="setup__default-row">
        <dt class="setup__default-label">Start time</dt>
        <dd class="setup__default-value">{defaultStartTime}</dd>
      </div>
      <div class="setup__default-row">
        <dt class="setup__default-label">Work duration</dt>
        <dd class="setup__default-value">08:00</dd>
      </div>
    </dl>
  </section>
</main>
