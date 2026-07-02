const testBtn = document.getElementById("testBtn");
const result = document.getElementById("result");

testBtn.addEventListener("click", async () => {
  result.textContent = "جاري اختبار الاتصال...";

  try {
    const { data, error } = await supabaseClient
      .from("test_table")
      .select("*");

    if (error) {
      result.textContent = "في خطأ: " + error.message;
      console.log("Supabase Error:", error);
      return;
    }

    result.textContent = "الاتصال شغال بنجاح ✅";
    console.log("Data:", data);
  } catch (err) {
    result.textContent = "في مشكلة في الاتصال. راجع بيانات Supabase.";
    console.log("JS Error:", err);
  }
});