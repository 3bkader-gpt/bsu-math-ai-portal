"""Run once with python -m scripts.publish_number_poll. Never sends push."""
from app.routes.student_polls import Config, Poll, SessionLocal, save


def main():
    data = Config(
        subject=10,
        title="نجهزلك ايه ف نظرية العدد والمنطق",
        description="معانا شرح الدكتور كامل ف 9 فيديوهات وشيت بابل وشيت مقالي وامتحان السنه اللي فاتت\nاختار اهم 3 حاجات محتاجها فعلا قبل الامتحان",
        options=[
            "تلخيص فيديوهات الدكتور والتركيز ع المهم",
            "حل الشيت المقالي خطوه بخطوه",
            "تحويل شيت البابل لامتحان تفاعلي بالتصحيح والشرح",
            "حل امتحان السنه اللي فاتت بالتفصيل",
            "امتحان متوقع بنفس اسلوب الدكتور",
            "ملخص المنهج كله ف ملف PDF واحد",
            "تجميع القوانين والتعريفات والاثباتات المهمه",
            "خطة مذاكره للوقت اللي فاضل",
        ],
        question="ايه اكتر حاجه واقفه معاك ف الماده",
        obstacles=["المنطق الرياضي", "الجبر البوليني", "نظرية العدد", "الاثباتات والمسائل المقاليه",
                   "مش عارف ابدأ منين", "لسه مبدأتش اصلا"],
    )
    with SessionLocal() as db:
        if any(p.config["title"] == data.title for p in db.query(Poll)):
            return
        pid = save(data, db=db)
        db.get(Poll, pid).active = True
        db.commit()
        print(pid)


if __name__ == "__main__":
    main()
