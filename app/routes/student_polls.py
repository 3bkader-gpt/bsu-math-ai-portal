"""Anonymous, editable ballots. Only aggregate counts leave the public API."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field
from sqlalchemy import Column, Integer, String, JSON, Boolean, ForeignKey, DDL, event
from sqlalchemy.orm import Session

from app.db.database import Base, SessionLocal, get_db
from app.db.models import PushSubscription
from app.services.auth_service import get_current_user
from app.services.notification_service import dispatch_web_push_payload

router = APIRouter(prefix="/api/polls")


class Poll(Base):
    __tablename__ = "student_polls"
    id = Column(Integer, primary_key=True)
    config = Column(JSON, nullable=False)
    active = Column(Boolean, nullable=False, default=False)
    notified = Column(Boolean, nullable=False, default=False)
    delivery = Column(JSON, nullable=True)


class Ballot(Base):
    __tablename__ = "student_ballots"
    poll_id = Column(Integer, ForeignKey("student_polls.id"), primary_key=True)
    voter = Column(String(64), primary_key=True)
    choices = Column(JSON, nullable=False)
    note = Column(String(500), nullable=False)
    obstacle = Column(Integer, nullable=True)


for table in (Poll.__table__, Ballot.__table__):
    event.listen(table, "after_create", DDL(
        "ALTER TABLE %(fullname)s ENABLE ROW LEVEL SECURITY"
    ).execute_if(dialect="postgresql"))


class Config(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    description: str = Field(min_length=1, max_length=600)
    subject: int = Field(gt=0)
    options: list[str] = Field(min_length=3, max_length=20)
    question: str = Field(default="", max_length=180)
    obstacles: list[str] = Field(default_factory=list, max_length=15)
    states: list[int] = Field(default_factory=list, max_length=20)


class Vote(BaseModel):
    key: UUID
    choices: list[int] = Field(max_length=3)
    note: str = Field(default="", max_length=500)
    obstacle: int | None = None


def admin(user=Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(403)


def summary(db, poll, private=False):
    cfg = poll.config
    counts = [0] * len(cfg["options"])
    obstacles = [0] * len(cfg["obstacles"])
    rows = db.query(Ballot).filter_by(poll_id=poll.id).all()
    for row in rows:
        for index in row.choices:
            counts[index] += 1
        if row.obstacle is not None:
            obstacles[row.obstacle] += 1
    result = dict(**cfg, id=poll.id, active=poll.active, total=len(rows), counts=counts)
    if private:
        result.update(notes=[r.note for r in rows if r.note], difficulties=obstacles,
                      notified=poll.notified, delivery=poll.delivery)
    return result


@router.get("")
def current(subject: int | None = None, poll: int | None = None, db: Session = Depends(get_db)):
    query = db.query(Poll)
    query = query.filter_by(id=poll) if poll else query.filter_by(active=True)
    for item in query.order_by(Poll.id.desc()):
        if subject is None or item.config["subject"] == subject:
            return summary(db, item)
    return None


@router.post("/{poll_id}/vote")
def vote(poll_id: int, data: Vote, db: Session = Depends(get_db)):
    item = db.query(Poll).filter_by(id=poll_id, active=True).with_for_update().first()
    if not item:
        raise HTTPException(409, "التصويت اتقفل")
    note = data.note.strip()
    if (not 1 <= len(data.choices) + bool(note) <= 3
            or len(set(data.choices)) != len(data.choices)
            or any(not 0 <= n < len(item.config["options"]) for n in data.choices)
            or (data.obstacle is not None and not 0 <= data.obstacle < len(item.config["obstacles"]))):
        raise HTTPException(422, "اختار من حاجة لـ 3 حاجات")
    key = sha256(data.key.bytes).hexdigest()
    ballot = db.get(Ballot, (poll_id, key))
    if ballot is None:
        ballot = Ballot(poll_id=poll_id, voter=key)
        db.add(ballot)
    ballot.choices, ballot.note, ballot.obstacle = data.choices, note, data.obstacle
    db.flush()
    result = summary(db, item)
    db.commit()
    return result


@router.get("/admin", dependencies=[Depends(admin)])
def dashboard(db: Session = Depends(get_db)):
    return [summary(db, p, True) for p in db.query(Poll).order_by(Poll.id.desc())]


@router.post("/admin/save", dependencies=[Depends(admin)])
def save(data: Config, poll: int = 0, db: Session = Depends(get_db)):
    cfg = data.model_dump()
    for values in (data.options, data.obstacles):
        if len(set(values)) != len(values) or any(not v.strip() or len(v) > 200 for v in values):
            raise HTTPException(422, "راجع الاختيارات المتكررة أو الفاضية")
    if bool(data.question.strip()) != bool(data.obstacles) or any(n not in (0, 1, 2) for n in data.states):
        raise HTTPException(422, "راجع السؤال الاختياري وإجاباته")
    item = db.query(Poll).filter_by(id=poll).with_for_update().first() if poll else Poll()
    if item is None:
        raise HTTPException(404)
    if poll and db.query(Ballot).filter_by(poll_id=poll).first():
        if any(cfg[k] != item.config[k] for k in ("options", "obstacles", "subject", "question")):
            raise HTTPException(409, "مينفعش تغير الاختيارات بعد أول صوت. اعمل استفتاء جديد")
    item.config = cfg
    db.add(item)
    db.flush()
    result = item.id
    db.commit()
    return result


def broadcast(poll_id):
    with SessionLocal() as db:
        item = db.get(Poll, poll_id)
        payload = {"title": item.config["title"],
                   "body": "اختار أهم 3 حاجات محتاجها قبل الامتحان وابعت اللينك لصحابك عشان يقولوا رأيهم كمان",
                   "data": {"url": f"/?poll={poll_id}", "tag": f"poll-{poll_id}", "actionTitle": "ابعت اختيارك"}}
        subs = db.query(PushSubscription).all()
    with ThreadPoolExecutor(max_workers=5) as pool:
        accepted = sum(pool.map(lambda sub: dispatch_web_push_payload(sub, payload), subs))
    with SessionLocal() as db:
        db.get(Poll, poll_id).delivery = [accepted, len(subs)]
        db.commit()
    return [accepted, len(subs)]


@router.post("/admin/{poll_id}/{action}", dependencies=[Depends(admin)])
def manage(poll_id: int, action: str, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    item = db.query(Poll).filter_by(id=poll_id).with_for_update().first()
    if not item:
        raise HTTPException(404)
    if action == "notify":
        if item.notified or not item.active:
            raise HTTPException(409, "الإشعار اتبعت قبل كده أو الاستفتاء مقفول")
        item.notified = True
        tasks.add_task(broadcast, poll_id)
    elif action in ("open", "close"):
        item.active = action == "open"
    else:
        raise HTTPException(404)
    db.commit()
    return True
