import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { cleanUp, createListing, createUser, makeAdmin, service, sql } from "../local-supabase";
import { enterCode, photo, recoveryCode, signedInPage, signIn, signupCode, test } from "./helpers";

test.afterAll(cleanUp);
const tag = () => randomUUID().slice(0, 6);

test("sign up, confirm by email, reset password, delete account", async ({ page }) => {
  const email = `new_${tag()}@example.com`;
  await page.goto("/signup?next=/search?q=كاميرا");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByLabel("كلمة المرور").fill("short");
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("8 أحرف");
  await page.getByLabel("كلمة المرور").fill("Passw0rd123");
  await expect(page.getByLabel("كلمة المرور")).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "إظهار ما كتبت" }).click();
  await expect(page.getByLabel("كلمة المرور")).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "إنشاء الحساب" }).click();
  await expect(page.getByRole("heading", { name: "أكّد بريدك" })).toBeVisible();
  await expect(page.getByRole("button", { name: /إرسال رمز جديد بعد \d+ ثانية/ })).toBeDisabled();
  const link = `/auth/confirm?token_hash=${sql(`select confirmation_token from auth.users where email = '${email}'`)}&type=email&next=/dashboard`;
  await enterCode(page, await signupCode(email));
  // Back to where the person was before signing up.
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(page.locator("header details")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /أهلاً مستخدم \d{4}/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "اختيار الاسم" })).toBeVisible();
  // The session outlives the tab.
  const again = await page.context().newPage();
  await again.goto("/dashboard");
  await expect(again.getByRole("heading", { name: /أهلاً/ })).toBeVisible();
  await again.close();

  await page.getByLabel("قائمة الحساب").click();
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await expect(page.getByRole("link", { name: "دخول", exact: true })).toBeVisible();
  await page.goto(link);
  await expect(page.locator("main").getByRole("alert")).toContainText("انتهت صلاحية الرابط");

  await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`, { method: "DELETE" });
  await page.goto("/forgot-password");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByRole("button", { name: "إرسال الرمز" }).click();
  await page.getByLabel("رمز الاستعادة").fill(await recoveryCode(email));
  await page.getByRole("button", { name: "متابعة" }).click();
  await page.getByLabel("كلمة المرور الجديدة").fill("Changed456");
  await page.getByRole("button", { name: "حفظ كلمة المرور" }).click();
  await page.waitForURL("**/dashboard");

  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "حذف الحساب" }).click();
  await page.getByRole("button", { name: "حذف حسابي" }).click();
  await page.waitForURL((url) => url.pathname === "/");
  const { data } = await service.auth.admin.listUsers({ perPage: 1000 });
  expect(data.users.some((user) => user.email === email)).toBe(false);
});

test("post, edit, pause, sell and delete a listing @mobile", async ({ page, browser }) => {
  const seller = await createUser("poster");
  const title = `طاولة خشب ${tag()}`;
  await signIn(page, seller);
  await page.goto("/sell");
  await page.getByRole("button", { name: "نشر الإعلان" }).click();
  await expect(page.getByText("أضف صورة واحدة على الأقل")).toBeVisible();
  await expect(page.getByText("اختر القسم", { exact: true }).last()).toBeVisible();

  await page.locator("input[type=file]").setInputFiles([await photo("a.jpg", "#884422"), await photo("b.jpg", "#224488")]);
  await expect(page.getByRole("img", { name: "الصورة 2" })).toBeVisible();
  await page.getByRole("button", { name: "اجعل الصورة 2 الرئيسية" }).click();
  await page.getByLabel("العنوان").fill(title);
  await page.getByLabel("القسم", { exact: true }).selectOption({ label: "الأثاث والمنزل" });
  await page.getByLabel("القسم الفرعي").selectOption({ label: "أخرى" });
  await page.getByLabel("الحالة").selectOption("good");
  await page.getByLabel("السعر بالدينار الكويتي").fill("٤٥٫٥");
  await page.getByLabel("الوصف").fill("طاولة طعام لستة أشخاص بحالة جيدة");
  await page.getByLabel("المحافظة").selectOption({ label: "حولي" });
  await page.getByLabel("المنطقة").selectOption({ label: "السالمية" });
  await page.getByLabel(/أوافق على التواصل عبر واتساب/).check();
  await page.getByLabel("رقم واتساب").fill("5551 2345");
  await page.getByRole("button", { name: "نشر الإعلان" }).click();
  await page.waitForURL("**/listing/*");
  const url = page.url();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.getByText("45.5 د.ك", { exact: true })).toBeVisible();
  // Photos really load, resized and re-encoded.
  const image = page.getByRole("img", { name: /صورة 1 من 2/ }).first();
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1600);
  await expect(image).toHaveAttribute("src", /\.webp$/);

  await page.getByRole("link", { name: "تعديل الإعلان" }).click();
  await page.getByRole("button", { name: "حذف الصورة 2" }).click();
  await page.getByLabel("السعر بالدينار الكويتي").fill("40");
  await page.getByRole("button", { name: "حفظ التعديلات" }).click();
  await page.waitForURL("**/listing/*");
  await expect(page.getByText("40 د.ك", { exact: true })).toBeVisible();
  // The removed photo and its thumbnail are gone from storage.
  expect((await service.storage.from("listing-images").list(seller.id)).data).toHaveLength(2);

  const visitor = await (await browser.newContext()).newPage();
  await page.goto("/dashboard/listings");
  await page.getByRole("button", { name: "إيقاف" }).click();
  await expect(page.getByText("أُوقف الإعلان ولم يعد يظهر للناس.")).toBeVisible();
  await expect(page.getByRole("button", { name: "إعادة النشر" })).toBeVisible();
  expect((await visitor.goto(url))?.status()).toBe(404);
  await page.getByRole("button", { name: "إعادة النشر" }).click();
  await expect(page.getByRole("button", { name: "تم البيع" })).toBeVisible();
  expect((await visitor.goto(url))?.status()).toBe(200);
  await page.getByRole("button", { name: "تم البيع" }).click();
  await expect(page.getByRole("button", { name: "إعادة النشر" })).toBeVisible();

  await page.getByRole("button", { name: "حذف", exact: true }).click();
  await page.getByRole("button", { name: "حذف الإعلان" }).click();
  await expect(page.getByText("لا توجد إعلانات هنا")).toBeVisible();
  expect((await service.storage.from("listing-images").list(seller.id)).data).toEqual([]);
});

test("search, filter, sort and page through results @mobile", async ({ page, isMobile }) => {
  const seller = await createUser("lister");
  const word = `بحث${tag()}`;
  await createListing(seller, { p_title: `غالي ${word}`, p_price: 300 });
  await createListing(seller, { p_title: `رخيص ${word}`, p_price: 10 });
  await createListing(seller, { p_title: `وسط ${word}`, p_price: 100, p_condition: "new" });
  await page.goto("/");
  await page.locator("main").getByRole("searchbox").fill(word);
  await page.locator("main").getByRole("button", { name: "بحث" }).click();
  const titles = page.locator("article h3");
  await expect(titles).toHaveCount(3);
  if (isMobile) await page.getByRole("button", { name: /الفلاتر/ }).click();
  await page.getByLabel("الترتيب").selectOption("price_asc");
  await page.getByRole("button", { name: "عرض النتائج" }).click();
  await expect(titles.first()).toContainText("رخيص");
  if (isMobile) await page.getByRole("button", { name: /الفلاتر/ }).click();
  await page.getByLabel("السعر من").fill("50");
  await page.getByLabel("السعر إلى").fill("200");
  await page.locator("select[name=governorate]").selectOption({ label: "حولي" });
  await page.locator("select[name=area]").selectOption({ label: "السالمية" });
  await page.getByRole("button", { name: "عرض النتائج" }).click();
  await expect(titles).toHaveCount(1);
  await expect(titles).toContainText("وسط");
  await page.goto(`/search?q=${encodeURIComponent(word)}&page=99&sort=x&min=abc`);
  // Past the end shows the last page, not a claim that nothing was found.
  await expect(titles.first()).toBeVisible();
  await expect(page.getByText("لا توجد إعلانات مطابقة")).toHaveCount(0);
  await page.goto("/category/electronics");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("الإلكترونيات والجوالات");
});

test("favorite, live chat, block, whatsapp and report", async ({ browser, page }) => {
  const [seller, buyer] = await Promise.all([createUser("chat_s"), createUser("chat_b")]);
  await seller.client.from("profile_contacts").update({ whatsapp_phone: "96599912345", share_whatsapp: true }).eq("user_id", seller.id);
  const title = `كاميرا ${tag()}`;
  const id = await createListing(seller, { p_title: title, p_whatsapp: true });

  // Signed out, both contact routes lead to login.
  await page.goto(`/listing/${id}`);
  await expect(page.getByRole("link", { name: "سجّل الدخول لمراسلة البائع" })).toBeVisible();
  expect(await page.content()).not.toContain("99912345");
  await page.goto(`/listing/${id}/whatsapp`);
  await expect(page).toHaveURL(/\/login\?next=/);

  await signIn(page, buyer);
  await page.goto(`/listing/${id}`);
  await page.getByRole("button", { name: "أضف للمفضلة" }).click();
  await expect(page.getByRole("button", { name: "في المفضلة" })).toBeEnabled();
  const redirect = await page.request.get(`/listing/${id}/whatsapp`, { maxRedirects: 0 });
  expect(redirect.headers().location).toMatch(/^https:\/\/wa\.me\/96599912345\?text=/);

  await page.getByRole("button", { name: "إبلاغ عن الإعلان" }).click();
  await page.getByLabel("السبب").selectOption("wrong_info");
  await page.getByRole("button", { name: "إرسال البلاغ" }).click();
  await expect(page.getByText("وصلنا بلاغك")).toBeVisible();
  await page.getByRole("button", { name: "إغلاق" }).last().click();

  const sellerPage = await signedInPage(browser, seller);
  await sellerPage.goto("/dashboard/messages");
  await expect(sellerPage.getByText("لا توجد محادثات")).toBeVisible();
  await page.getByLabel("رسالة للبائع").fill("هل يوجد ضمان؟");
  await page.getByRole("button", { name: "إرسال الرسالة" }).click();
  await page.waitForURL("**/dashboard/messages/*");

  // The seller's inbox updates without a reload.
  await sellerPage.getByRole("link", { name: /هل يوجد ضمان/ }).click();
  await expect(sellerPage.getByRole("log")).toContainText("هل يوجد ضمان؟");
  await expect(sellerPage.getByText("جارٍ الاتصال بالمحادثة")).toBeHidden();
  await expect(page.getByText("جارٍ الاتصال بالمحادثة")).toBeHidden();
  await sellerPage.getByLabel("اكتب رسالتك").fill("نعم، سنة <b>كاملة</b>");
  await sellerPage.getByLabel("اكتب رسالتك").press("Enter");
  await expect(page.getByRole("log")).toContainText("نعم، سنة <b>كاملة</b>");

  await sellerPage.getByRole("button", { name: "حظر", exact: true }).click();
  await sellerPage.getByRole("dialog").getByRole("button", { name: "حظر", exact: true }).click();
  await expect(sellerPage.getByText("حظرت هذا المستخدم")).toBeVisible();
  await page.getByLabel("اكتب رسالتك").fill("ألو؟");
  await page.getByLabel("إرسال", { exact: true }).click();
  await expect(page.getByText("لا يمكن إرسال رسائل في هذه المحادثة.")).toBeVisible();

  await page.goto("/dashboard/favorites");
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
});

test("profile and avatar settings", async ({ page }) => {
  const user = await createUser("prof");
  await signIn(page, user);
  await page.goto("/dashboard/settings");
  await page.locator("input[type=file]").setInputFiles(await photo("me.jpg", "#6c877b"));
  await expect(page.getByRole("button", { name: "إزالة الصورة" })).toBeVisible();
  await page.getByLabel("اسم المستخدم").fill("logta_admin");
  await page.getByRole("button", { name: "حفظ الملف" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("محجوز");
  const name = `prof_${tag()}`;
  await page.getByLabel("اسم المستخدم").fill(name);
  await page.getByLabel("نبذة").fill("أبيع كتبي");
  await page.getByRole("button", { name: "حفظ الملف" }).click();
  await expect(page.getByText("حُفظت بيانات الملف.")).toBeVisible();
  await page.goto(`/u/${name}`);
  await expect(page.getByText("أبيع كتبي")).toBeVisible();
  await page.goto("/dashboard/settings");
  await page.getByRole("button", { name: "إزالة الصورة" }).click();
  await expect(page.getByRole("button", { name: "إزالة الصورة" })).toBeHidden();
  expect((await service.storage.from("avatars").list(user.id)).data).toEqual([]);
});

test("admin dashboard moderates, and is invisible to others", async ({ browser, page }) => {
  const [admin, seller, reporter] = await Promise.all([createUser("chief"), createUser("shady"), createUser("rep")]);
  await makeAdmin(admin);
  const title = `ساعة مقلدة ${tag()}`;
  const id = await createListing(seller, { p_title: title });
  await reporter.client.from("reports").insert({ listing_id: id, reason: "fraud", details: "ماركة مقلدة" });

  expect((await page.goto("/admin"))?.status()).toBe(404);
  await signIn(page, seller);
  for (const path of ["", "/users", "/reports", "/listings", "/content", "/log"]) expect((await page.goto(`/admin${path}`))?.status()).toBe(404);

  const desk = await signedInPage(browser, admin);
  await desk.goto("/admin");
  await expect(desk.getByRole("heading", { name: "الإحصائيات" })).toBeVisible();
  await desk.goto("/admin/reports");
  const report = desk.getByRole("listitem").filter({ hasText: title });
  await expect(report).toContainText("ماركة مقلدة");
  await report.getByRole("button", { name: "إزالة" }).click();
  await desk.getByRole("dialog").getByLabel("السبب").fill("سلعة مقلدة");
  await desk.getByRole("dialog").getByRole("button", { name: "إزالة" }).click();
  await expect(report.getByRole("button", { name: "استعادة" })).toBeVisible();
  await report.getByRole("button", { name: "تمت المعالجة" }).click();
  await expect(report).toHaveCount(0);

  await page.goto("/dashboard/listings");
  await expect(page.getByText("السبب: سلعة مقلدة")).toBeVisible();
  await expect(page.getByRole("link", { name: "تعديل" })).toHaveCount(0);

  await desk.goto(`/admin/users?q=${seller.username}`);
  await desk.getByRole("button", { name: "حظر المستخدم" }).click();
  await desk.getByRole("dialog").getByRole("button", { name: "حظر" }).click();
  await expect(desk.getByRole("button", { name: "إلغاء الحظر" })).toBeVisible();
  await page.goto("/sell");
  await expect(page.getByText("حسابك موقوف، ولا يمكنك نشر إعلانات.")).toBeVisible();

  await desk.goto("/admin/log");
  await expect(desk.getByText(title)).toBeVisible();
});

test("admin manages categories, areas and content", async ({ page, browser }) => {
  const admin = await createUser("editor");
  await makeAdmin(admin);
  await signIn(page, admin);
  const slug = `test-${tag()}`;
  const form = page.locator("section").filter({ hasText: "قسم جديد" });
  await page.goto("/admin/categories");
  await form.getByLabel("الاسم", { exact: true }).fill(`قسم ${slug}`);
  await form.getByLabel("الاسم بالإنجليزية").fill(`Category ${slug}`);
  await form.getByLabel("الرابط بالإنجليزية").fill(slug);
  await form.getByRole("button", { name: "إضافة القسم" }).click();
  const visitor = await (await browser.newContext()).newPage();
  const row = page.getByRole("main").locator("li").filter({ hasText: `قسم ${slug}` });
  await expect(row).toBeVisible();
  await visitor.goto(`/category/${slug}`);
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(`قسم ${slug}`);
  await row.locator("summary").click();
  await row.getByRole("button", { name: "حذف القسم" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "حذف القسم" }).click();
  await expect(row).toHaveCount(0);

  await page.goto("/admin/areas");
  const jahra = page.locator("details").filter({ hasText: "الجهراء" });
  await jahra.locator("summary").click();
  const area = `منطقة ${tag()}`;
  await jahra.getByLabel("اسم المنطقة").last().fill(area);
  await jahra.getByRole("button", { name: "إضافة منطقة" }).click();
  await expect.poll(async () => (await service.from("areas").select("id").eq("name_ar", area)).data?.length).toBe(1);
  await service.from("areas").delete().eq("name_ar", area);

  await page.goto("/admin/content");
  const term = `ممنوع${tag()}`;
  await page.getByLabel("العبارة الممنوعة").fill(term);
  await page.getByRole("button", { name: "إضافة", exact: true }).click();
  await page.getByRole("button", { name: `حذف ${term}` }).click();
  await expect(page.getByRole("button", { name: `حذف ${term}` })).toHaveCount(0);
});

test("sends a strict content security policy and redirects private pages", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'(;|$)/);
  for (const path of ["/sell", "/dashboard/messages", "/dashboard/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?next=/);
  }
  await page.goto("/auth/confirm?token_hash=bad&type=email&next=https://evil.example");
  await expect(page).toHaveURL(/127\.0\.0\.1:3000\/login\?error=link/);
});
