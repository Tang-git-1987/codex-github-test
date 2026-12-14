const checkButton = document.querySelector("#check-button");
const statusMessage = document.querySelector("#status-message");

checkButton.addEventListener("click", () => {
  const now = new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date());

  statusMessage.textContent = `✅ 页面运行正常。检查时间：${now}`;
  statusMessage.classList.add("success");
  checkButton.textContent = "检查完成";
});
