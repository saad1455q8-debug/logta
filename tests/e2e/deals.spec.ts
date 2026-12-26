import { expect } from "@playwright/test";
import { cleanUp, createListing, createUser, makeAdmin, service, sql } from "../local-supabase";
import { photo, signedInPage, signIn, test } from "./helpers";

test.afterAll(cleanUp);
const tag = () => Math.random().toString(36).slice(2, 8);
const aged = (id: string) => sql(`update public.profiles set created_at = now() - interval '5 days' where id = '${id}'`);
const recheck = (id: string) => sql(`delete from private.alert_checks where user_id = '${id}'`);
const subId = (slug: string) => Number(sql(`select id from public.subcategories where slug = '${slug}' limit 1`));
const parentId = (slug: string) => Number(sql(`select category_id from public.subcategories where slug = '${slug}' limit 1`));

test("offer, counter-offer, agreement, handover and review between two people @mobile", async ({ page, browser }) => {
  test.setTimeout(80_000);
  const [seller, buyer] = await Promise.all([createUser("soum_s"), createUser("soum_b")]);
  aged(buyer.id);
  const title = `دراجة ${tag()}`, comment = `الدراجة مثل الوصف ${tag()}`;
  const id = await createListing(seller, { p_title: title, p_price: 100 });

  await page.goto(`/listing/${id}`);
  await expect(page.getByRole("link", { name: "سجّل الدخول لتقدّم سومك" })).toBeVisible();
  await signIn(page, buyer);
  await page.goto(`/listing/${id}`);
  await page.getByRole("button", { name: "قدّم سومك" }).click();
  await page.getByLabel("المبلغ بالدينار الكويتي").fill("10");
  await page.getByRole("button", { name: "إرسال السوم" }).click();
  await expect(page.getByText("السوم أقل من الحد المقبول")).toBeVisible();
  // Arabic digits, as people type them.
  await page.getByLabel("المبلغ بالدينار الكويتي").fill("٧٠");
  await page.getByRole("button", { name: "إرسال السوم" }).click();
  await expect(page.getByText("عرضك 70 د.ك بانتظار الرد")).toBeVisible();
  await expect(page.getByRole("button", { name: "قدّم سومك" })).toHaveCount(0);

  const other = await signedInPage(browser, seller);
  await other.goto("/dashboard/notifications");
  await other.getByRole("link", { name: /قدّم سوماً بمبلغ 70 د.ك/ }).click();
  await other.waitForURL("**/dashboard/offers");
  await other.getByRole("button", { name: "عرض مقابل" }).click();
  await other.getByLabel("المبلغ بالدينار الكويتي").fill("90");
  await other.getByRole("button", { name: "إرسال العرض" }).click();
  await expect(other.getByText("عرضك 90 د.ك بانتظار الرد")).toBeVisible();

  await page.goto("/dashboard/offers");
  await expect(page.getByRole("heading", { name: "تحتاج إجراء منك (1)" })).toBeVisible();
  await page.getByRole("button", { name: "قبول 90 د.ك" }).click();
  await expect(page.getByText("اتفقتما على 90 د.ك")).toBeVisible();
  await page.getByRole("link", { name: "المحادثة" }).click();
  await page.waitForURL("**/dashboard/messages/*");
  await expect(page.getByText("اتفقتما على 90 د.ك")).toBeVisible();
  await page.getByRole("button", { name: "استلمت الغرض" }).click();
  await page.getByRole("button", { name: "نعم، استلمته" }).click();
  await expect(page.getByText("سجّلنا تأكيدك، وننتظر تأكيد الطرف الآخر.")).toBeVisible();

  // Before the seller agrees that it was sold, there is nothing to rate.
  await expect(page.getByRole("button", { name: "نشر التقييم" })).toHaveCount(0);
  await other.goto("/dashboard/offers");
  await other.getByRole("button", { name: "تم البيع" }).click();
  await other.getByRole("button", { name: "نعم، تم البيع" }).click();
  await expect(other.getByText("تم البيع بتأكيد الطرفين.")).toBeVisible();

  await page.goto("/dashboard/offers");
  await page.getByRole("button", { name: "نشر التقييم" }).click();
  await expect(page.getByText("اختر عدد النجوم")).toBeVisible();
  await page.getByLabel("4 من 5: جيد").check({ force: true });
  await page.getByLabel("تعليق (اختياري)").fill(comment);
  await page.getByRole("button", { name: "نشر التقييم" }).click();
  await expect(page.getByText("نشرت تقييمك لهذا التعامل.")).toBeVisible();
  await page.goto(`/u/${seller.username}`);
  await expect(page.getByText(comment)).toBeVisible();
  await expect(page.locator("header").getByText("4 من 5")).toBeVisible();

  await other.goto(`/u/${seller.username}`);
  await other.getByRole("button", { name: "إبلاغ عن التقييم" }).click();
  await other.getByLabel("السبب").selectOption("offensive");
  await other.getByRole("button", { name: "إرسال البلاغ" }).click();
  await expect(other.getByText("وصلنا بلاغك")).toBeVisible();
  const admin = await createUser("soum_a");
  await makeAdmin(admin);
  const office = await signedInPage(browser, admin);
  await office.goto("/admin/reports");
  const report = office.getByRole("listitem").filter({ hasText: comment });
  await report.getByRole("button", { name: "إخفاء التقييم" }).click();
  await expect(report.getByRole("button", { name: "إظهار التقييم" })).toBeVisible();
  await page.goto(`/u/${seller.username}`);
  await expect(page.getByText(comment)).toHaveCount(0);
  await Promise.all([other.context().close(), office.context().close()]);
});

test("a sale agreed in the chat is recorded for both", async ({ page, browser }) => {
  const [seller, buyer] = await Promise.all([createUser("sale_s"), createUser("sale_b")]);
  const listing = await createListing(seller, { p_title: `رف ${tag()}`, p_negotiable: false });
  const { data: chat } = await buyer.client.rpc("start_conversation", { p_listing: listing, p_body: "متوفر؟" });
  await signIn(page, seller);
  await page.goto(`/dashboard/messages/${chat}`);
  await expect(page.getByText("بعت الغرض لهذا الشخص؟")).toHaveCount(0);
  await seller.client.from("messages").insert({ conversation_id: chat!, body: "نعم" });
  await page.reload();
  await page.getByRole("button", { name: "سجّل البيع" }).click();
  await page.getByRole("button", { name: "نعم، تم البيع" }).click();
  await expect(page.getByText("سجّلنا تأكيدك، وننتظر تأكيد الطرف الآخر.")).toBeVisible();
  const other = await signedInPage(browser, buyer);
  await other.goto(`/listing/${listing}`).catch(() => null);
  await other.goto("/dashboard/offers");
  await expect(other.getByText("يقول البائع إنه باعك الغرض. هل استلمته؟")).toBeVisible();
  await other.getByRole("button", { name: "إلغاء الاتفاق" }).click();
  await other.getByRole("button", { name: "إلغاء الاتفاق" }).last().click();
  await expect(other.getByRole("heading", { name: "السابقة (1)" })).toBeVisible();
  await other.context().close();
});

test("subcategory filters, a saved search and its alert @mobile", async ({ page, isMobile }) => {
  const [seller, fan] = await Promise.all([createUser("flt_s"), createUser("flt_f")]);
  const word = `سيارة${tag()}`;
  const car = (p_title: string, p_attributes: object) => createListing(seller, { p_title: `${word} ${p_title}`, p_category: parentId("cars"), p_subcategory: subId("cars"), p_price: 3000, p_attributes });
  await car("قديمة", { make: "toyota", year: 2008, mileage: 250000 });
  await car("حديثة", { make: "toyota", year: 2021, mileage: 40000 });
  await car("ثانية", { make: "nissan", year: 2021 });
  await signIn(page, fan);
  await page.goto(`/search?q=${encodeURIComponent(word)}`);
  const titles = page.locator("article h3");
  await expect(titles).toHaveCount(3);
  if (isMobile) await page.getByRole("button", { name: /الفلاتر/ }).click();
  await page.locator("select[name=category]").selectOption("vehicles");
  await page.getByLabel("القسم الفرعي").selectOption("cars");
  await page.getByLabel("الشركة").selectOption("toyota");
  await page.getByLabel("سنة الصنع من").fill("٢٠١٥");
  await page.getByRole("button", { name: "عرض النتائج" }).click();
  await expect(titles).toHaveCount(1);
  await expect(titles).toContainText("حديثة");
  await expect(page.getByText("تويوتا · 2021 · 40,000 كم")).toBeVisible();
  await expect(page).toHaveURL(/f_make=toyota&f_year_min=2015/);

  await page.getByRole("button", { name: "احفظ البحث" }).click();
  await expect(page.getByText("حُفظ البحث. نخبرك")).toBeVisible();
  await page.goto("/dashboard/searches");
  await expect(page.getByText("سيارات، تويوتا، سنة الصنع من 2015").first()).toBeVisible();
  const fresh = await car("جديدة", { make: "toyota", year: 2023 });
  recheck(fan.id);
  await page.goto("/dashboard/notifications");
  await page.getByRole("link", { name: /إعلانات جديدة تطابق بحثك: 1/ }).click();
  await expect(titles).toHaveCount(2);
  await page.goto(`/listing/${fresh}`);
  await expect(page.locator("dl:visible").getByText("2023")).toBeVisible();
  // The same page in English.
  await page.goto(`/en/listing/${fresh}`);
  await expect(page.locator("dl:visible").getByText("Toyota")).toBeVisible();
  await page.goto("/dashboard/searches");
  // Having chosen English, the person stays in it.
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No saved searches")).toBeVisible();
});

test("following a seller and a lower price reach the notifications", async ({ page }) => {
  const [seller, fan] = await Promise.all([createUser("fol_s"), createUser("fol_f")]);
  const first = await createListing(seller, { p_title: `مصباح ${tag()}`, p_price: 50 });
  await signIn(page, fan);
  await page.goto(`/u/${seller.username}`);
  await page.getByRole("button", { name: "متابعة البائع" }).click();
  await expect(page.getByRole("button", { name: "تتابعه" })).toBeEnabled();
  await page.goto(`/listing/${first}`);
  await page.getByRole("button", { name: "أضف للمفضلة" }).click();
  await expect(page.getByRole("button", { name: "في المفضلة" })).toBeEnabled();
  const second = `مكتب ${tag()}`;
  await createListing(seller, { p_title: second });
  await service.from("listings").update({ price: 40 }).eq("id", first);
  recheck(fan.id);
  await page.goto("/dashboard/notifications");
  await expect(page.getByText(/انخفض سعر «مصباح .*» إلى 40 د.ك/)).toBeVisible();
  await expect(page.getByText("كان 50 د.ك")).toBeVisible();
  await page.getByRole("link", { name: /إعلانات جديدة من مستخدم fol_s: 1/ }).click();
  await expect(page.getByRole("heading", { name: second })).toBeVisible();
  await page.goto("/dashboard/following");
  await expect(page.getByRole("link", { name: second })).toBeVisible();
  await page.getByRole("button", { name: "تتابعه" }).click();
  await expect(page.getByText("لا تتابع أحداً بعد")).toBeVisible();
  expect((await fan.client.from("follows").select()).data).toEqual([]);
});

test("a draft keeps its photos and details, and can be previewed before posting @mobile", async ({ page }) => {
  const seller = await createUser("prev");
  const title = `آيفون للمعاينة ${tag()}`;
  await signIn(page, seller);
  await page.goto("/sell");
  await page.locator("input[type=file]").setInputFiles([await photo("a.jpg", "#884422"), await photo("b.jpg", "#224488")]);
  await expect(page.getByRole("img", { name: "الصورة 2" })).toBeVisible();
  await page.getByLabel("العنوان").fill(title);
  await page.getByLabel("القسم", { exact: true }).selectOption({ label: "الإلكترونيات والجوالات" });
  await page.getByRole("button", { name: "معاينة" }).click();
  await expect(page.getByText("اختر القسم الفرعي", { exact: true }).last()).toBeVisible();
  await page.getByLabel("القسم الفرعي").selectOption({ label: "جوالات" });
  await page.getByLabel("الشركة").selectOption("apple");
  await page.getByLabel("السعة").selectOption("256");
  await page.getByLabel("صحة البطارية").fill("٩١");
  await page.getByLabel("الحالة").selectOption("good");
  await page.getByLabel("السعر بالدينار الكويتي").fill("210");
  await page.getByLabel("الوصف").fill("جهاز نظيف مع الكرتون والشاحن الأصلي");
  await page.getByLabel("المحافظة").selectOption({ label: "حولي" });
  await page.getByLabel("المنطقة").selectOption({ label: "السالمية" });
  await expect(page.getByText("المسودة محفوظة على هذا الجهاز.")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "أكمل الكتابة" }).click();
  await expect(page.getByRole("img", { name: "الصورة 2" })).toBeVisible();
  await expect(page.getByLabel("السعة")).toHaveValue("256");
  await page.getByLabel("صحة البطارية").fill("150");
  await page.getByRole("button", { name: "معاينة" }).click();
  await expect(page.getByText("اكتب رقماً صحيحاً من 1 إلى 100")).toBeVisible();
  await page.getByLabel("صحة البطارية").fill("91");
  await page.getByRole("button", { name: "معاينة" }).click();
  const preview = page.getByRole("dialog", { name: "معاينة الإعلان" });
  await expect(preview.getByRole("heading", { name: title })).toBeVisible();
  await expect(preview.getByText("210 د.ك")).toBeVisible();
  await expect(preview.getByText("91%")).toBeVisible();
  // A preview is only a look: nothing has been posted.
  expect((await service.from("listings").select("id").eq("seller_id", seller.id)).data).toEqual([]);
  await preview.getByRole("button", { name: "رجوع للتعديل" }).click();
  await expect(page.getByLabel("العنوان")).toHaveValue(title);
  await page.getByRole("button", { name: "معاينة" }).click();
  await preview.getByRole("button", { name: "نشر الإعلان" }).click();
  await page.waitForURL("**/listing/*");
  await expect(page.locator("dl:visible").getByText("آبل")).toBeVisible();
  await page.getByRole("link", { name: "تعديل الإعلان" }).click();
  await expect(page.getByLabel("السعة")).toHaveValue("256");
  await page.goto("/sell");
  await expect(page.getByRole("button", { name: "أكمل الكتابة" })).toHaveCount(0);
});

test("today's finds are real, recent and shared between sellers @mobile", async ({ page }) => {
  const seller = await createUser("today");
  const word = `لقطة${tag()}`;
  const ids = [];
  for (const n of [1, 2, 3]) ids.push(await createListing(seller, { p_title: `${word} رقم ${n}` }));
  const old = await createListing(seller, { p_title: `${word} أمس` });
  await service.from("listings").update({ created_at: new Date(Date.now() - 30 * 3600_000).toISOString() }).eq("id", old);
  // The list is kept for a minute, so ask until it is fresh.
  await expect.poll(async () => { await page.goto("/today"); return page.locator("article h3").filter({ hasText: word }).count(); }, { timeout: 90_000, intervals: [2000, 5000] }).toBe(2);
  await expect(page.getByRole("heading", { name: `${word} أمس` })).toHaveCount(0);
  await expect(page.locator("main").getByText("إعلان تجريبي")).toHaveCount(0);
});

test("the administration can add and hide a subcategory", async ({ page }) => {
  const admin = await createUser("sub_admin");
  await makeAdmin(admin);
  const slug = `t-${tag()}`;
  await signIn(page, admin);
  await page.goto("/admin/categories");
  await page.locator("details", { has: page.locator("input[name=slug][value=vehicles]") }).locator("summary").first().click();
  const add = page.locator("form:visible", { has: page.locator("input[name=category_id]") }).filter({ has: page.getByRole("button", { name: "إضافة" }) });
  await add.getByLabel("اسم القسم الفرعي").fill("قسم اختبار");
  await add.getByLabel("الرابط بالإنجليزية").fill(slug);
  await add.getByRole("button", { name: "إضافة" }).click();
  await expect(page.getByText("حُفظ القسم الفرعي.").first()).toBeVisible();
  const row = page.locator("form:visible", { has: page.locator(`input[name=slug][value="${slug}"]`) });
  await row.getByLabel("ظاهر").uncheck();
  await row.getByRole("button", { name: "حفظ" }).click();
  await expect.poll(() => sql(`select is_active from public.subcategories where slug = '${slug}'`)).toBe("f");
  sql(`delete from public.subcategories where slug = '${slug}'`);
});

test("feedback from a visitor reaches the administration, and the trial can be switched on @mobile", async ({ page, browser, isMobile }) => {
  const note = `الزر صغير ${tag()}`;
  await page.goto("/feedback");
  await page.getByRole("button", { name: "إرسال الملاحظة" }).click();
  await expect(page.getByText("اختر عدد النجوم")).toBeVisible();
  await page.getByLabel("4 من 5: سهل").check({ force: true });
  await page.getByLabel(/هل واجهتك مشكلة/).fill(note);
  await page.getByRole("button", { name: "إرسال الملاحظة" }).click();
  await expect(page.getByText("وصلتنا ملاحظتك")).toBeVisible();
  await page.goto("/beta");
  await expect(page.getByRole("listitem").filter({ hasText: "انشر إعلاناً حقيقياً" })).toBeVisible();

  const admin = await createUser("fb_admin");
  await makeAdmin(admin);
  const office = await signedInPage(browser, admin);
  await office.goto("/admin/feedback");
  const item = office.getByRole("listitem").filter({ hasText: note });
  await expect(item).toContainText("زائر");
  await item.getByRole("button", { name: "تمت المعالجة" }).click();
  await expect(item).toHaveCount(0);
  if (!isMobile) {
    await office.getByRole("button", { name: "تشغيل التجربة" }).click();
    await expect(office.getByRole("button", { name: "إيقاف التجربة" })).toBeVisible();
    expect(sql("select beta_open from public.site_settings")).toBe("t");
    await office.getByRole("button", { name: "إيقاف التجربة" }).click();
    await expect(office.getByRole("button", { name: "تشغيل التجربة" })).toBeVisible();
  }
  sql(`delete from public.feedback where problem = '${note}'`);
  await office.context().close();
});
