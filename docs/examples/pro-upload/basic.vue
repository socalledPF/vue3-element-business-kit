<script setup lang="ts">
import { ref } from 'vue'

const fileUrls = ref<string[]>([])
</script>

<template>
  <ProUpload
    v-model="fileUrls"
    list-type="drag"
    value-format="urls"
    accept=".png,.jpg,.pdf"
    :max-size="5"
    :limit="3"
    multiple
  />
</template>
