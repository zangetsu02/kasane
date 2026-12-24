<template>
  <div class="min-h-dvh pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
    <AppNav />
    <main class="mx-auto max-w-[90rem] px-4 pb-10 pt-6 md:px-10 md:pt-12">
      <slot />
    </main>
  </div>
</template>
