const STORAGE_KEY = "student-attendance-data";

const form = document.querySelector("#studentForm");
const nameInput = document.querySelector("#studentName");
const registerInput = document.querySelector("#registerNumber");
const dateInput = document.querySelector("#attendanceDate");
const rows = document.querySelector("#studentRows");
const emptyState = document.querySelector("#emptyState");
const message = document.querySelector("#message");
const totalStudents = document.querySelector("#totalStudents");
const presentCount = document.querySelector("#presentCount");
const markedCount = document.querySelector("#markedCount");
const reportOutput = document.querySelector("#reportOutput");

function getToday() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

dateInput.value = getToday();

let students = [];
const savedData = localStorage.getItem(STORAGE_KEY);

if (savedData) {
  try {
    const parsedData = JSON.parse(savedData);
    if (!Array.isArray(parsedData)) {
      throw new Error("Saved data is not a student list.");
    }
    students = parsedData;
  } catch (error) {
    setMessage("Saved data could not be read. Add your students again.", true);
    console.error("Could not load attendance data:", error);
  }
}

function setMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
    return true;
  } catch (error) {
    setMessage("Could not save data in this browser.", true);
    console.error("Could not save attendance data:", error);
    return false;
  }
}

function findRecord(student, date) {
  return student.attendances.find((record) => record.date === date);
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function addCell(row, text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  row.append(cell);
}

function renderStudents() {
  const selectedDate = dateInput.value;
  rows.replaceChildren();
  emptyState.hidden = students.length > 0;

  let presentToday = 0;
  let markedToday = 0;

  students.forEach((student) => {
    const presentDays = student.attendances.filter(
      (record) => record.status === "Present"
    ).length;
    const recordedDays = student.attendances.length;
    const percentage = recordedDays
      ? Math.round((presentDays / recordedDays) * 100)
      : 0;
    const todayRecord = findRecord(student, selectedDate);

    if (todayRecord) {
      markedToday += 1;
      if (todayRecord.status === "Present") presentToday += 1;
    }

    const row = document.createElement("tr");
    addCell(row, student.name, "student-name");
    addCell(row, student.registerNumber);
    addCell(row, `${presentDays} / ${recordedDays}`);

    const percentageCell = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = "percentage";
    badge.textContent = `${percentage}%`;
    percentageCell.append(badge);
    row.append(percentageCell);

    const statusCell = document.createElement("td");
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Attendance status for ${student.name}`);

    const chooseOption = document.createElement("option");
    chooseOption.value = "";
    chooseOption.textContent = "Choose";
    select.append(chooseOption);

    ["Present", "Absent"].forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      select.append(option);
    });

    select.value = todayRecord ? todayRecord.status : "";
    statusCell.append(select);
    row.append(statusCell);

    const recordsCell = document.createElement("td");
    recordsCell.className = "records-cell";
    recordsCell.textContent = student.attendances.length
      ? student.attendances
          .map((record) => `${formatDate(record.date)}: ${record.status}`)
          .join(" · ")
      : "No attendance recorded";
    recordsCell.title = recordsCell.textContent;
    row.append(recordsCell);

    const actionCell = document.createElement("td");
    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "button button-primary save-attendance";
    saveButton.textContent = "Save";
    saveButton.addEventListener("click", () => {
      if (!dateInput.value) {
        setMessage("Choose an attendance date first.", true);
        dateInput.focus();
        return;
      }

      if (!select.value) {
        setMessage(`Choose Present or Absent for ${student.name}.`, true);
        select.focus();
        return;
      }

      const previousRecord = findRecord(student, dateInput.value);
      const previousStatus = previousRecord ? previousRecord.status : null;

      if (previousRecord) {
        previousRecord.status = select.value;
      } else {
        student.attendances.push({
          date: dateInput.value,
          status: select.value
        });
      }

      if (saveData()) {
        setMessage(`Attendance saved for ${student.name}.`);
        renderStudents();
      } else if (previousRecord) {
        previousRecord.status = previousStatus;
      } else {
        student.attendances.pop();
      }
    });
    actionCell.append(saveButton);
    row.append(actionCell);
    rows.append(row);
  });

  totalStudents.textContent = students.length;
  presentCount.textContent = presentToday;
  markedCount.textContent = markedToday;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const registerNumber = registerInput.value.trim();

  if (!name || !registerNumber) {
    setMessage("Enter both the student name and register number.", true);
    return;
  }

  const duplicate = students.some(
    (student) =>
      student.registerNumber.toLowerCase() === registerNumber.toLowerCase()
  );
  if (duplicate) {
    setMessage("That register number is already in the class list.", true);
    registerInput.focus();
    return;
  }

  students.push({ name, registerNumber, attendances: [] });
  if (saveData()) {
    form.reset();
    setMessage(`${name} was added.`);
    renderStudents();
    nameInput.focus();
  } else {
    students.pop();
  }
});

dateInput.addEventListener("change", () => {
  setMessage("");
  renderStudents();
});

document.querySelector("#generateReport").addEventListener("click", () => {
  const reportDate = dateInput.value;
  if (!reportDate) {
    setMessage("Choose a date before generating the report.", true);
    dateInput.focus();
    return;
  }

  const present = students.filter((student) => {
    const record = findRecord(student, reportDate);
    return record && record.status === "Present";
  }).length;
  const absent = students.filter((student) => {
    const record = findRecord(student, reportDate);
    return record && record.status === "Absent";
  }).length;

  const lines = [
    `Attendance report — ${formatDate(reportDate)}`,
    `Students: ${students.length} | Present: ${present} | Absent: ${absent} | Not marked: ${students.length - present - absent}`,
    "",
    ...students.map((student) => {
      const record = findRecord(student, reportDate);
      const presentDays = student.attendances.filter(
        (entry) => entry.status === "Present"
      ).length;
      const totalDays = student.attendances.length;
      const percentage = totalDays
        ? Math.round((presentDays / totalDays) * 100)
        : 0;
      return `${student.name} (${student.registerNumber}) — ${
        record ? record.status : "Not marked"
      } — ${percentage}% overall`;
    })
  ];

  reportOutput.textContent = lines.join("\n");
  setMessage("The report is ready below.");
});

renderStudents();