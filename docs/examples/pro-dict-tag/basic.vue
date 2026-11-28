<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <div>Tag 模式：<ProDictTag value="active,pending,disabled" dict-type="user_status" mode="tag" /></div>
    <div>Dot 模式：<ProDictTag value="active,pending,disabled" dict-type="user_status" mode="dot" /></div>
    <div>Text 模式：<ProDictTag value="rd,pm" dict-type="department" mode="text" /></div>
  </div>
</template>
