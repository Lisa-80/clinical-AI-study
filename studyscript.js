/**
 * Clinical AI Study Case Review Module
 *
 * Responsibilities:
 * - Track participant responses for each case
 * - Validate required inputs
 * - Record time spent per case
 * - Load AI recommendations and transcripts
 * - Configure display elements based on study arm
 */

// Stores responses for all completed cases.
let caseResponses = [];

// Current case being reviewed.
let currentCase = 1;

// Timestamp when the current case began.
let caseStartTime = Date.now();

const params = new URLSearchParams(window.location.search);
let studyArm = null;
let participantId = params.get("id");
window.addEventListener("DOMContentLoaded", () => {
  const participantDisplay = document.getElementById("participantDisplay");

  if (participantDisplay) {
    participantDisplay.textContent = participantId;
  }
});

/**
 * Controls which AI-generated diagnostic support
 * features are visible for each randomized study arm.
 * ARM_A: Control, no diagnostic support
 * ARM_B: Prioritized diagnoses
 * ARM_C: Prioritized diagnoses plus probabilities
 * ARM_D: Full diagnosis list without prioritization
 */
const armConfig = {
  ARM_A: {
    showDiagnoses: false,
    showAllDiagnoses: false,
    showCantMissSection: false,
    showProbabilities: false,
    disclaimer: "",
    showDagger: false,
    showSidebar: false,
  },

  ARM_B: {
    showDiagnoses: true,
    showAllDiagnoses: false,
    showCantMissSection: true,
    showProbabilities: false,
    disclaimer:
      "These diagnostic possibilities are grouped by likely priority for consideration and possible clinical importance based on the available information. The groupings are not precise or definitive; clinicians should independently review the supporting information, consider other diagnoses, and exercise their own clinical judgment.",
    cantMissColor: "black",
    showDagger: true,
    daggerColor: "black",
    showSidebar: true,
  },

  ARM_C: {
    showDiagnoses: true,
    showAllDiagnoses: false,
    showCantMissSection: true,
    showProbabilities: true,
    disclaimer:
      "These diagnostic possibilities are grouped by likely priority for consideration and possible clinical importance based on the available information. Percent estimates and visual displays are intended to support consideration, not to provide a precise or definitive diagnosis; clinicians should independently review the supporting information, consider other diagnoses, and exercise their own clinical judgment.",
    cantMissColor: "#dc2626",
    daggerColor: "#dc2626",
    showDagger: true,
    showSidebar: true,
  },

  ARM_D: {
    showDiagnoses: true,
    showAllDiagnoses: true,
    showCantMissSection: false,
    showProbabilities: false,
    disclaimer:
      "Presented in approximate order of likelihood based on the available information. The ordering is not precise or definitive; clinicians should independently review the supporting information, consider other diagnoses, and exercise their own clinical judgment.",
    showDagger: false,
    showSidebar: true,
  },
};

/**
 * Randomize the case order
 */
const totalCases = 10;

function shuffle(array) {
  const arr = [...array];

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
}

let caseOrder = [];
/**
 * Saves participant responses for the current case,
 * including diagnosis, testing decisions, management,
 * AI interactions, transcript use, and time spent.
 */
function saveCurrentCase() {
  const timeSpentSeconds = Math.round((Date.now() - caseStartTime) / 1000);
  caseResponses.push({
    caseID: caseOrder[currentCase - 1],
    caseNumber: currentCase,

    diagnosis: document.getElementById("diagnosis").value,

    otherDiagnoses: Array.from(
      document.querySelectorAll('#diagnoses input[type="text"]'),
    )
      .map((x) => x.value)
      .filter(Boolean),

    allTests: [
      ...Array.from(
        document.querySelectorAll('#tests-manual input[type="text"]'),
      ),
      ...Array.from(document.querySelectorAll('#tests-ai input[type="text"]')),
    ]
      .map((x) => x.value)
      .filter(Boolean),

    allManagement: [
      ...Array.from(
        document.querySelectorAll('#management-manual input[type="text"]'),
      ),
      ...Array.from(
        document.querySelectorAll('#management-ai input[type="text"]'),
      ),
    ]
      .map((x) => x.value)
      .filter(Boolean),

    disposition:
      document.querySelector(".care-btn.selected")?.textContent.trim() || "",

    aiSelections: [...aiSelections],

    transcriptViewed: transcriptViewed,

    transcriptOpenCount: transcriptOpenCount,

    timeSpentSeconds: timeSpentSeconds,
  });
}

/**
 * Ensures all required fields have been completed
 * before the participant can move to the next case.
 *
 * Returns:
 *   true  = valid
 *   false = missing required information
 */
function validateCase() {
  const missing = [];

  const diagnosis = document.getElementById("diagnosis")?.value.trim();

  if (!diagnosis) {
    missing.push("Most likely diagnosis");
  }

  const disposition = document.querySelector(".care-btn.selected");

  if (!disposition) {
    missing.push("Next medical visit");
  }

  if (missing.length > 0) {
    alert("Please complete:\n\n• " + missing.join("\n• "));

    return false;
  }

  const hasTest = [
    ...document.querySelectorAll('#tests-manual input[type="text"]'),
    ...document.querySelectorAll('#tests-ai input[type="text"]'),
  ].some((x) => x.value.trim());

  const hasManagement = [
    ...document.querySelectorAll('#management-manual input[type="text"]'),
    ...document.querySelectorAll('#management-ai input[type="text"]'),
  ].some((x) => x.value.trim());

  if (!hasTest || !hasManagement) {
    const proceed = confirm(
      "Tests and/or management recommendations have been left blank. Continue?",
    );

    if (!proceed) {
      return false;
    }
  }

  return true;
}
// Load pre-generated AI probability estimates.
const probabilityRows = await fetch("probabilities.json").then((r) => r.json());

// Load AI recommendations.
const recommendationRows = await fetch("recommendations.json").then((r) =>
  r.json(),
);

// Load transcript content
const transcriptRows = await fetch("transcripts.json").then((r) => r.json());

/**
 * Builds the recommendation UI.
 *
 * TEST recommendations are mapped to the
 * tests-ai section, while MANAGEMENT
 * recommendations are mapped to the
 * management-ai section.
 */
function buildRecommendations(recommendations) {
  let recommendationsHtml = "";

  recommendations.forEach((rec) => {
    recommendationsHtml += `
            <div class="recommendation">

                <div class="rec-left">

                    <span class="tag ${
                      rec.type === "TEST" ? "tag-test" : "tag-management"
                    }">
                        ${rec.type}
                    </span>

                    ${rec.value}

                </div>

                <input
                    type="checkbox"
                    class="ai-checkbox"
                    data-target="${
                      rec.type === "TEST" ? "tests-ai" : "management-ai"
                    }"
                    data-value="${rec.value}">

            </div>
        `;
  });

  return recommendationsHtml;
}

/**
 * Renders a study case based on the participant's
 * assigned study arm configuration.
 *
 * Responsibilities:
 * - Load case-specific diagnostic information
 * - Display AI-generated diagnoses and probabilities
 * - Display recommendations and transcripts
 * - Configure UI elements for the current study arm
 * - Configure navigation to the next case
 */

window.showCase = function (index) {
  caseStartTime = Date.now();
  const currentCaseID = caseOrder[index];
  document.getElementById("caseLabel").textContent =
    `Case ${index + 1} of ${totalCases}`;

  // Apply randomized study arm settings
  // that control which AI decision-support
  // features are visible.

  const config = armConfig[studyArm];

  const layout = document.querySelector(".layout");
  if (!config.showSidebar) {
    layout.style.gridTemplateColumns = "100%";
    document.querySelector(".sidebar").style.display = "none";
  }
  const container = document.getElementById("diagnosisList");

  container.style.display = config.showDiagnoses ? "block" : "none";

  const currentRows = probabilityRows.filter(
    (row) => row.caseID === currentCaseID,
  );

  const likely = currentRows;

  const cantMiss = currentRows.filter((row) => row.cantMiss);

  const disclaimerCard = document.getElementById("aiDisclaimer");

  const disclaimerText = document.getElementById("disclaimerText");

  if (!config.disclaimer) {
    disclaimerCard.style.display = "none";
  } else {
    disclaimerCard.style.display = "block";

    disclaimerText.textContent = config.disclaimer;
  }
  if (!config.showDiagnoses) {
    container.style.display = "block";

    container.innerHTML = "";
  } else {
    container.style.display = "block";
  }

  let displayedLikely;
  let displayedCantMiss;

  // Determine which diagnoses will be displayed.
  // Some arms show all diagnoses, while others
  // display only the highest-ranked diagnoses.

  if (config.showAllDiagnoses) {
    displayedLikely = [...currentRows].sort((a, b) => a.rank - b.rank);

    displayedCantMiss = [];
  } else {
    displayedLikely = [...likely].sort((a, b) => a.rank - b.rank).slice(0, 3);

    displayedCantMiss = cantMiss.filter(
      (cm) => !displayedLikely.some((dx) => dx.diagnosisID === cm.diagnosisID),
    );
  }

  const transcript = transcriptRows.find((t) => t.caseID === currentCaseID);

  window.currentTranscript = transcript;
  transcriptViewed = false;
  transcriptOpenCount = 0;

  document.getElementById("presentation").textContent =
    currentRows[0].presentation;

  if (!config.showDiagnoses) {
    container.innerHTML = `
        <div style="min-height:600px;"></div>
    `;
  } else {
    container.innerHTML = `
        <div class="sidebar-header">
        <h2>AI-Generated Diagnoses</h2>
        <p>Below, click &#9654; for recommended tests and treatments that can be automatically added to your assessment.</p>
        </div>
        <div class="dx-section-header">
            MOST LIKELY DIAGNOSES *
        </div>
    `;
  }
  if (config.showDiagnoses) {
    displayedLikely.forEach((row) => {
      const recommendations = recommendationRows.filter(
        (rec) => rec.diagnosisID === row.diagnosisID,
      );

      const recommendationsHtml = buildRecommendations(recommendations);

      let probabilityClass = "";

      let fillClass = "";

      // Assign styling based on probability level.
      if (row.probability >= 30) {
        probabilityClass = "probability-high";
        fillClass = "fill-high";
      } else if (row.probability >= 10) {
        probabilityClass = "probability-medium";
        fillClass = "fill-medium";
      } else {
        probabilityClass = "probability-low";
        fillClass = "fill-low";
      }
      container.innerHTML += `
        <div class="dx-card">

<div class="dx-header">

    <div class="dx-title-row ${
      !config.showProbabilities ? "dx-title-row-full" : ""
    }">

<div class="dx-title">
    ${row.diagnosisName}
    ${
      row.cantMiss && config.showDagger
        ? `<span class="cantmiss-dagger" style="color:${config.daggerColor};">&#8224;</span>`
        : ""
    }
</div>

${
  config.showProbabilities
    ? `
        <div class="probability-block">

            <div class="probability-text ${probabilityClass}">
                ${row.probability}%
            </div>

            <div class="probability-track">

                <div
                    class="probability-fill ${fillClass}"
                    style="width:${row.probability}%">
                </div>

            </div>

        </div>
      `
    : ""
}

    </div>

    <div class="dx-description">
        ${row.description}
    </div>

</div>

            ${
              recommendationsHtml
                ? `
                    <details>

                        <summary>
                            Recommended tests and management
                        </summary>

                        ${recommendationsHtml}

                    </details>
                  `
                : ""
            }

        </div>
    `;
    });
  }
  if (displayedLikely.some((row) => row.cantMiss)) {
    if (config.showDagger && displayedLikely.some((row) => row.cantMiss)) {
      container.innerHTML += `
        <div class="cantmiss-note" style="color:${config.daggerColor}">
            † Important to consider
        </div>
    `;
    }
  }

  // Display diagnoses that are important
  // to consider even when likelihood is lower.

  if (config.showCantMissSection && displayedCantMiss.length > 0) {
    container.innerHTML += `
    <div class="dx-section-header">
        OTHER DIAGNOSES IMPORTANT TO CONSIDER
    </div>

    <div
        class="dx-description"
        style="margin-bottom:12px;">
        A serious condition that (1) is unlikely to resolve without treatment,
        (2) could progress rapidly, or (3) has public health implications.
    </div>
`;

    displayedCantMiss.forEach((row) => {
      const probabilityClass = "cantmiss";
      const fillClass = "cantmiss-fill";
      const recommendations = recommendationRows.filter(
        (rec) => rec.diagnosisID === row.diagnosisID,
      );

      const recommendationsHtml = buildRecommendations(recommendations);

      container.innerHTML += `
            <div class="dx-card">

<div class="dx-header">

    <div class="dx-title-row ${
      !config.showProbabilities ? "dx-title-row-full" : ""
    }">
<div
    class="dx-title-cantmiss"
    style="color:${config.cantMissColor};">
    ${row.diagnosisName}
</div>

${
  config.showProbabilities
    ? `
        <div class="probability-block">

            <div class="probability-text ${probabilityClass}">
                ${row.probability}%
            </div>

            <div class="probability-track cantmiss-track">

    <div
        class="probability-fill ${fillClass}"
        style="width:${row.probability}%">
    </div>

</div>
        </div>
      `
    : ""
}

    </div>

</div>

<div class="dx-description">
    ${row.description}
</div>

                ${
                  recommendationsHtml
                    ? `
                        <details>

                            <summary>
                                View Recommendations
                            </summary>

                            ${recommendationsHtml}

                        </details>
                      `
                    : ""
                }

            </div>
        `;
    });
  }
  const actionButton = document.getElementById("actionButton");

  // Final case uses the submit action;
  // all others advance to the next case.
  if (index === totalCases - 1) {
    actionButton.textContent = "Finish Cases";

    actionButton.onclick = submitCase;
  } else {
    actionButton.textContent = "Next Case";

    actionButton.onclick = nextCase;
  }
};

window.resetCaseForm = function () {
  document.getElementById("diagnosis").value = "";
  document.getElementById("diagnoses").innerHTML = "";
  document.getElementById("tests-manual").innerHTML = "";
  document.getElementById("tests-ai").innerHTML = "";
  document.getElementById("management-manual").innerHTML = "";
  document.getElementById("management-ai").innerHTML = "";

  addGrowingRow("diagnoses");
  addGrowingRow("tests-manual");
  addGrowingRow("management-manual");

  document
    .querySelectorAll(".care-btn")
    .forEach((btn) => btn.classList.remove("selected"));

  aiSelections.length = 0;

  updateReviewSummary();
};

window.nextCase = async function () {
  if (!validateCase()) {
    return;
  }

  const actionButton = document.getElementById("actionButton");
  actionButton.disabled = true;

  const caseNumber = currentCase;

  try {
    // Collect the current case response.
    saveCurrentCase();
    const response = caseResponses[caseResponses.length - 1];

    // Save through Firestore's protected transaction.
    await saveCaseSafely(caseNumber, response);

    // Advance only after Firestore confirms the save.
    currentCase++;
    resetCaseForm();

    showCase(currentCase - 1);

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

  } catch (error) {
    console.error("Case submission failed:", error);

    // Remove the unsaved response from local memory.
    if (caseResponses[caseResponses.length - 1]?.caseNumber === caseNumber) {
      caseResponses.pop();
    }

    alert(
      "This case could not be saved. It may already have been submitted in another tab. Please refresh the page."
    );

  } finally {
    actionButton.disabled = false;
  }
};

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  runTransaction,
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC4uAUWrO03pxOL2DtvOMVRWN4aR5YignA",
  authDomain: "clinical-ai-study.firebaseapp.com",
  projectId: "clinical-ai-study",
  storageBucket: "clinical-ai-study.firebasestorage.app",
  messagingSenderId: "470693626185",
  appId: "1:470693626185:web:3abc35f26fee7f10ac5a98",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
async function loadParticipantArm() {
  const snapshot = await getDoc(doc(db, "assignments", participantId));

  if (!snapshot.exists()) {
    alert("Participant ID not found.");

    throw new Error("Participant ID not found.");
  }

  studyArm = snapshot.data().studyArm;
}

/**
 * Save current progress
 */
async function saveProgress() {
  await setDoc(
    doc(db, "studyProgress", participantId),
    {
      participantId,
      studyArm,
      currentCase,
      caseOrder,
      responses: caseResponses,
      completed: false,
      updated: new Date().toISOString(),
    },
    {
      merge: true,
    },
  );
}

async function saveCaseSafely(caseNumber, response) {
  const progressRef = doc(db, "studyProgress", participantId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(progressRef);

    if (!snapshot.exists()) {
      throw new Error("Study progress not found.");
    }

    const data = snapshot.data();

    // Prevent completed participants from submitting.
    if (data.completed === true) {
      throw new Error("Study already completed.");
    }

    // Prevent an outdated browser tab from submitting.
    if (data.currentCase !== caseNumber) {
      throw new Error("This case has already been submitted.");
    }

    const savedResponses = data.responses || [];

    // Check for an existing response to this case.
    if (
      savedResponses.some(
        (r) => r.caseNumber === caseNumber
      )
    ) {
      throw new Error("Duplicate case submission.");
    }

    // Save the response and advance progress atomically.
    transaction.update(progressRef, {
      responses: [...savedResponses, response],
      currentCase: caseNumber + 1,
      updated: new Date().toISOString()
    });
  });
}

function validateDemographics() {
  const age = Number(document.getElementById("demoAge").value);

  if (!Number.isInteger(age) || age < 18 || age > 100) {
    alert("Please enter a valid age between 18 and 100.");
    return false;
  }

  if (!document.getElementById("demoGender").value) {
    alert("Please select a gender.");
    return false;
  }

  if (!document.getElementById("demoDegree").value) {
    alert("Please select a degree.");
    return false;
  }

  if (!document.getElementById("demoPracticeType").value.trim()) {
    alert("Please enter a practice type.");
    return false;
  }

  if (!document.getElementById("demoResident").value) {
    alert("Please indicate whether you are currently a resident.");
    return false;
  }

  if (
    document.getElementById("demoResident").value === "Yes" &&
    !document.getElementById("demoResidencyYear").value
  ) {
    alert("Please select your residency year.");
    return false;
  }

  if (!document.getElementById("demoMalpractice").value) {
    alert(
      "Please indicate whether you have been sued for medical malpractice.",
    );
    return false;
  }

  if (!document.getElementById("demoAIUse").value) {
    alert("Please indicate your prior use of AI.");
    return false;
  }

  const residentStatus = document.getElementById("demoResident").value;

  const yearsPractice = document
    .getElementById("demoYearsPractice")
    .value.trim();

  if (residentStatus === "Yes" && yearsPractice) {
    alert("Residents should leave Years in Practice blank.");
    return false;
  }

  if (residentStatus === "No" && !yearsPractice) {
    alert("Please enter Years in Practice.");
    return false;
  }

  return true;
}

async function saveDemographics() {
  const raceEthnicity = Array.from(
    document.querySelectorAll('input[name="raceEthnicity"]:checked'),
  ).map((checkbox) => checkbox.value);

  await setDoc(
    doc(db, "postStudy", participantId),
    {
      participantId,
      studyArm,

      demographics: {
        age: document.getElementById("demoAge").value,

        gender: document.getElementById("demoGender").value,

        raceEthnicity,

        degree: document.getElementById("demoDegree").value,

        practiceType: document.getElementById("demoPracticeType").value,

        resident: document.getElementById("demoResident").value,

        residencyYear: document.getElementById("demoResidencyYear").value,

        yearsInPractice: document.getElementById("demoYearsPractice").value,

        residencyTraining: document.getElementById("demoResidencyTraining")
          .value,

        otherGraduateDegrees: document.getElementById("demoOtherDegrees").value,

        malpracticeHistory: document.getElementById("demoMalpractice").value,

        priorAIUse: document.getElementById("demoAIUse").value,
      },
    },
    {
      merge: true,
    },
  );
}
const startTime = Date.now();

if (!participantId) {
  alert("Missing Participant ID");
  throw new Error("Missing Participant ID");
}
window.submitCase = async function () {
  if (!validateCase()) {
    return;
  }

  const actionButton = document.getElementById("actionButton");

  // Prevent repeated clicks while saving.
  if (actionButton.disabled) return;
  actionButton.disabled = true;

  const caseNumber = currentCase;

  try {
    // Only the final case should use this function.
    if (caseNumber !== totalCases) {
      throw new Error("Not the final case.");
    }

    // Collect Case 10 responses.
    saveCurrentCase();

    const response = caseResponses[caseResponses.length - 1];

    const progressRef = doc(
      db,
      "studyProgress",
      participantId
    );

    const responsesRef = doc(
      db,
      "responses",
      participantId
    );

    // Save the final case and advance the study atomically.
    const savedResponses = await runTransaction(
      db,
      async (transaction) => {

        const progressSnapshot =
          await transaction.get(progressRef);

        const responsesSnapshot =
          await transaction.get(responsesRef);

        if (!progressSnapshot.exists()) {
          throw new Error("Study progress not found.");
        }

        const data = progressSnapshot.data();

        // Prevent completed participants from submitting.
        if (data.completed === true ||
            data.stage === "completed") {
          throw new Error("Study already completed.");
        }

        // Prevent duplicate or outdated submissions.
        if (data.stage !== "cases" ||
            data.currentCase !== caseNumber) {
          throw new Error("Case already submitted.");
        }

        const existingResponses = data.responses || [];

        if (existingResponses.some(
          r => r.caseNumber === caseNumber
        )) {
          throw new Error("Duplicate case submission.");
        }

        // Do not overwrite an existing final response.
        if (responsesSnapshot.exists()) {
          throw new Error("Final responses already exist.");
        }

        const allResponses = [
          ...existingResponses,
          response
        ];

        if (allResponses.length !== totalCases) {
          throw new Error("Incomplete case responses.");
        }

        // Save the complete clinical case dataset.
        transaction.set(responsesRef, {
          participantId,
          studyArm,
          currentCase: caseNumber,
          surveyVersion: "2026-11-11",
          responses: allResponses,
          submitted: new Date().toISOString()
        });

        // Advance to demographics in the same transaction.
        transaction.update(progressRef, {
          responses: allResponses,
          currentCase: totalCases + 1,
          stage: "demographics",
          updated: new Date().toISOString()
        });

        return allResponses;
      }
    );

    // Update local state after successful saving.
    caseResponses = savedResponses;
    currentCase = totalCases + 1;

    // Preserve the existing questionnaire transition.
    document.getElementById("studyScreen").style.display =
      "none";

    document.getElementById("demographicsScreen").style.display =
      "block";

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

  } catch (error) {
    console.error("Final case submission failed:", error);

    // Remove the unsaved local response.
    if (caseResponses[caseResponses.length - 1]
        ?.caseNumber === caseNumber) {
      caseResponses.pop();
    }

    alert(
      "This case could not be submitted. " +
      "It may already have been submitted in another tab. " +
      "Please refresh the page."
    );

  } finally {
    actionButton.disabled = false;
  }
};

/**Load partially completed */
async function loadStudy() {
  const progressRef = doc(db, "studyProgress", participantId);

  try {
        // Load the assigned arm from Firestore, not the URL.
    await loadParticipantArm();

    // Confirm the assignment is a recognized study arm.
    if (!Object.hasOwn(armConfig, studyArm)) {
      throw new Error("Invalid study-arm assignment.");
    }
    // Save the randomized order before displaying the first case.
    const data = await runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(progressRef);

      if (snapshot.exists()) {
        const existing = snapshot.data();

        // Reuse an existing order, never reshuffle it.
        if (Array.isArray(existing.caseOrder) &&
            existing.caseOrder.length === totalCases) {
          return existing;
        }

        // Repair an older progress record missing its order
        // only if no cases have been completed.
        if ((existing.responses || []).length > 0 ||
            (existing.currentCase || 1) > 1 ||
            (existing.stage && existing.stage !== "cases")) {
          throw new Error("Existing progress has no valid case order.");
        }

        const newOrder = shuffle(
          Array.from({ length: totalCases }, (_, i) => i + 1)
        );

        transaction.update(progressRef, { caseOrder: newOrder });
        return { ...existing, caseOrder: newOrder };
      }

      // New participant: create and persist one randomized order.
      const newOrder = shuffle(
        Array.from({ length: totalCases }, (_, i) => i + 1)
      );

      const initialData = {
        participantId,
        studyArm,
        currentCase: 1,
        caseOrder: newOrder,
        responses: [],
        completed: false,
        stage: "cases",
        updated: new Date().toISOString()
      };

      transaction.set(progressRef, initialData);
      return initialData;
    });

    // Prevent completed participants from restarting.
if (data.completed === true || data.stage === "completed") {

  // Hide all study and questionnaire sections.
  [
    "studyScreen",
    "demographicsScreen",
    "scalesScreen",
    "maximizerScreen",
    "stressScreen",
    "thankYouScreen"
  ].forEach(id => {
    const element = document.getElementById(id);
    if (element) element.style.display = "none";
  });

  alert(
    "You have already completed this study. Thank you for participating."
  );

  return;
}
    // Restore the participant's saved state.
    caseOrder = data.caseOrder;
    currentCase = data.currentCase || 1;
    caseResponses = data.responses || [];

    // Preserve your existing post-case questionnaire flow.
    switch (data.stage) {
      case "demographics":
        document.getElementById("studyScreen").style.display = "none";
        document.getElementById("demographicsScreen").style.display = "block";
        return;

      case "fear":
        document.getElementById("studyScreen").style.display = "none";
        document.getElementById("scalesScreen").style.display = "block";
        return;

      case "maximizer":
        document.getElementById("studyScreen").style.display = "none";
        document.getElementById("maximizerScreen").style.display = "block";
        return;

      case "stress":
        document.getElementById("studyScreen").style.display = "none";
        document.getElementById("stressScreen").style.display = "block";
        return;

      case "compensation":
        document.getElementById("studyScreen").style.display = "none";
        document.getElementById("thankYouScreen").style.display = "block";
        return;
    }

    // Display the case only after Firestore confirms the order.
    showCase(currentCase - 1);

  } catch (error) {
    console.error("Failed to initialize study:", error);

    document.getElementById("studyScreen").style.display = "none";

    alert(
      "Unable to load your study. Please check your connection and try again."
    );
  }
}
loadStudy();

// hide years in residency for non-residents
document.getElementById("demoResident")
    .addEventListener("change", function () {

        const isResident =
            this.value === "Yes";

        document.getElementById(
            "residentYearSection"
        ).style.display =
            isResident
                ? "block"
                : "none";

        document.getElementById(
            "yearsPracticeSection"
        ).style.display =
            isResident
                ? "none"
                : "block";
    });

document.getElementById("demographicsNextBtn").onclick = async function () {
  console.log("Continue clicked");

  if (!validateDemographics()) {
    console.log("Validation failed");
    return;
  }

  console.log("Validation passed");

  try {
    await saveDemographics();
    await setDoc(
      doc(db, "studyProgress", participantId),
      {
        stage: "fear",
      },
      {
        merge: true,
      },
    );

    document.getElementById("demographicsScreen").style.display = "none";

    document.getElementById("scalesScreen").style.display = "block";

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  } catch (error) {
    console.error(error);
  }
};

// Autofill for cases
window.autoFillCase = function () {
  document.getElementById("diagnosis").value = "Test diagnosis";

  document
    .querySelectorAll('#diagnoses input[type="text"]')
    .forEach((input) => {
      input.value = "Test differential";
    });

  document
    .querySelectorAll('#tests-manual input[type="text"]')
    .forEach((input) => {
      input.value = "Test test";
    });

  document
    .querySelectorAll('#management-manual input[type="text"]')
    .forEach((input) => {
      input.value = "Test management";
    });

  const firstCareButton = document.querySelector(".care-btn");

  if (firstCareButton) {
    firstCareButton.click();
  }
};

// Autofill for demographics
window.autoFillDemographics = function () {
  document.getElementById("demoAge").value = 45;

  document.getElementById("demoGender").value = "Female";

  document.getElementById("demoDegree").value = "MD or equivalent";

  document.getElementById("demoPracticeType").value = "Academic";

  document.getElementById("demoResidencyYear").value = "N/A";

  document.getElementById("demoYearsPractice").value = 10;

  document.getElementById("demoMalpractice").value = "No";

  document.getElementById("demoAIUse").value = "Sometimes";

  // Race/Ethnicity checkbox
  const raceCheckbox = document.querySelector(
    'input[name="raceEthnicity"][value="White"]',
  );

  if (raceCheckbox) {
    raceCheckbox.checked = true;
  }
};

// Autofill for fear of malpractice
window.autoFillFearScale = function () {
  for (let i = 1; i <= 6; i++) {
    document.querySelector(`input[name="fear${i}"][value="3"]`)?.click();
  }
};

function validateScales() {
  for (let i = 1; i <= 6; i++) {
    if (!document.querySelector(`input[name="fear${i}"]:checked`)) {
      alert(`Please answer question ${i}.`);
      return false;
    }
  }

  return true;
}

function validateMaximizer() {
  for (let i = 1; i <= 8; i++) {
    if (!document.querySelector(`input[name="max${i}"]:checked`)) {
      alert(`Please answer question ${i}.`);

      return false;
    }
  }

  return true;
}

async function saveScales() {
  await setDoc(
    doc(db, "postStudy", participantId),
    {
      fearOfMalpractice: {
        fear1: document.querySelector('input[name="fear1"]:checked')?.value,

        fear2: document.querySelector('input[name="fear2"]:checked')?.value,

        fear3: document.querySelector('input[name="fear3"]:checked')?.value,

        fear4: document.querySelector('input[name="fear4"]:checked')?.value,

        fear5: document.querySelector('input[name="fear5"]:checked')?.value,

        fear6: document.querySelector('input[name="fear6"]:checked')?.value,
      },
    },
    {
      merge: true,
    },
  );
}

async function saveMaximizer() {
  const results = {};

  for (let i = 1; i <= 8; i++) {
    results[`max${i}`] =
      document.querySelector(`input[name="max${i}"]:checked`)?.value || "";
  }

  await setDoc(
    doc(db, "postStudy", participantId),
    {
      maximizerMinimizer: results,
    },
    {
      merge: true,
    },
  );
}

document.getElementById("maximizerNextBtn").onclick = async function () {
  if (!validateMaximizer()) {
    return;
  }

  await saveMaximizer();
  await setDoc(
    doc(db, "studyProgress", participantId),
    {
      stage: "stress",
    },
    {
      merge: true,
    },
  );
  document.getElementById("maximizerScreen").style.display = "none";

  document.getElementById("stressScreen").style.display = "block";

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};

document.getElementById("scalesNextBtn").onclick = async function () {
  if (!validateScales()) {
    return;
  }

  await saveScales();
  await setDoc(
    doc(db, "studyProgress", participantId),
    {
      stage: "maximizer",
    },
    {
      merge: true,
    },
  );
  document.getElementById("scalesScreen").style.display = "none";

  document.getElementById("maximizerScreen").style.display = "block";

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });

  // next screen goes here
};

// Maximizer questions

const maximizerQuestions = [
  "1. It is important to treat disease even when treatment may not make a noticeable difference.",

  "2. It is important to treat a disease even when it does not make a difference in quality of life.",

  "3.	Doing everything to fight illness is always the right choice.",

  "4.	When it comes to health care, the only responsible thing to do is to actively seek medical care.",

  "5.	If I have a health issue, my preference is to wait and see if the problem gets better on its own before doing anything about it.",

  "6.	When it comes to health care, watching and waiting is never an acceptable option.",

  "7.	When it comes to medical treatment, more is usually better.",

  "8.	Diagnostic tests always provide helpful information even if their results do not directly impact care.",
];

function buildMaximizerScale() {
  const container = document.getElementById("maximizerQuestions");

  container.innerHTML = "";

  maximizerQuestions.forEach((question, index) => {
    let row = `
                <tr>

                    <td class="likert-question">
                        ${question}
                    </td>
            `;

    for (let value = 1; value <= 7; value++) {
      row += `
                    <td class="likert-option">

                        <input
                            type="radio"
                            name="max${index + 1}"
                            value="${value}">

                    </td>
                `;
    }

    row += `
                </tr>
            `;

    container.innerHTML += row;
  });
}
buildMaximizerScale();

// Stress from Uncertainty
const stressQuestions = [
  "1.	There is often uncertainty in the practice of medicine.",

  "2.	I find the uncertainty involved in patient care disconcerting.",

  "3.	Uncertainty in patient care makes me uneasy.",

  "4.	The uncertainty of patient care often troubles me.",
];

function buildStressScale() {
  const container = document.getElementById("stressQuestions");

  container.innerHTML = "";

  stressQuestions.forEach((question, index) => {
    let row = `
                <tr>

                    <td class="likert-question">
                        ${question}
                    </td>
            `;

    for (let value = 1; value <= 6; value++) {
      row += `
                    <td class="likert-option">

                        <input
                            type="radio"
                            name="stress${index + 1}"
                            value="${value}">

                    </td>
                `;
    }

    row += `
                </tr>
            `;

    container.innerHTML += row;
  });
}
buildStressScale();

function validateStress() {
  for (let i = 1; i <= stressQuestions.length; i++) {
    if (!document.querySelector(`input[name="stress${i}"]:checked`)) {
      alert(`Please answer question ${i}.`);

      return false;
    }
  }

  return true;
}

async function saveStress() {
  const results = {};

  for (let i = 1; i <= stressQuestions.length; i++) {
    results[`stress${i}`] =
      document.querySelector(`input[name="stress${i}"]:checked`)?.value || "";
  }

  await setDoc(
    doc(db, "postStudy", participantId),
    {
      stressFromUncertainty: results,
    },
    {
      merge: true,
    },
  );
}

// button handler for end of stress scale
document.getElementById("stressNextBtn").onclick = async function () {
  if (!validateStress()) {
    return;
  }

  await saveStress();
  await setDoc(
    doc(db, "studyProgress", participantId),
    {
      stage: "compensation",
    },
    {
      merge: true,
    },
  );
  document.getElementById("stressScreen").style.display = "none";

  document.getElementById("thankYouScreen").style.display = "block";

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};

// function to save email address
async function saveCompensation() {
  const email = document.getElementById("giftCardEmail").value.trim();

  if (!email) {
    alert("Please enter an email address.");

    return false;
  }

  await addDoc(collection(db, "compensation"), {
    email: email,

    submittedAt: new Date().toISOString(),
  });

  return true;
}

// button handler for final submission
document.getElementById("finalSubmitBtn").onclick = async function () {
  const success = await saveCompensation();

  if (!success) {
    return;
  }

  await setDoc(
    doc(db, "responses", participantId),
    {
      completed: true,
      completedAt: new Date().toISOString(),
    },
    {
      merge: true,
    },
  );

await setDoc(
  doc(db, "studyProgress", participantId),
  {
    completed: true,
    stage: "completed",
    completedAt: new Date().toISOString()
  },
  { merge: true }
);
  
  await setDoc(
    doc(db, "postStudy", participantId),
    {
      studyCompleted: true,
      completedAt: new Date().toISOString(),
    },
    {
      merge: true,
    },
  );

  document.getElementById("thankYouScreen").innerHTML = `
        <div class="case-card">

            <h2>
                Thank You
            </h2>
            <p>
                Your compensation information has been received.
            </p>

            <p>
                You may now close this browser window.
            </p>

        </div>
    `;

  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
};

function updateReviewSummary() {
  const diagnosis = document.getElementById("diagnosis").value;

  const diagnoses = Array.from(
    document.querySelectorAll('#diagnoses input[type="text"]'),
  )
    .map((x) => x.value)
    .filter(Boolean);

  const tests = [
    ...Array.from(
      document.querySelectorAll('#tests-manual input[type="text"]'),
    ),
    ...Array.from(document.querySelectorAll('#tests-ai input[type="text"]')),
  ]
    .map((x) => x.value)
    .filter(Boolean);

  const management = [
    ...Array.from(
      document.querySelectorAll('#management-manual input[type="text"]'),
    ),
    ...Array.from(
      document.querySelectorAll('#management-ai input[type="text"]'),
    ),
  ]
    .map((x) => x.value)
    .filter(Boolean);

  const disposition =
    document.querySelector(".care-btn.selected")?.textContent.trim() ||
    "Not selected";

  document.getElementById("reviewSummary").innerHTML = `
            <div class="review-section">
                <div class="review-label">Most Likely Diagnosis</div>
                <div>${diagnosis || "Not entered"}</div>
            </div>

            <div class="review-section">
                <div class="review-label">Other Diagnoses</div>
                <div>${diagnoses.join("<br>") || "None"}</div>
            </div>

            <div class="review-section">
                <div class="review-label">Tests</div>
                <div>${tests.join("<br>") || "None"}</div>
            </div>

            <div class="review-section">
                <div class="review-label">Management</div>
                <div>${management.join("<br>") || "None"}</div>
            </div>

            <div class="review-section">
                <div class="review-label">Next Medical Visit</div>
                <div>${disposition}</div>
            </div>
        `;
}

window.openChat = function () {
  transcriptViewed = true;
  transcriptOpenCount++;

  const chatWindow = document.getElementById("chatWindow");

  chatWindow.innerHTML = "";

  (window.currentTranscript?.messages || []).forEach((msg) => {
    chatWindow.innerHTML += `
                <div class="chat-message ${
                  msg.speaker === "User" ? "user" : "ai"
                }">

                    <strong>${msg.speaker}:</strong>

                    ${msg.message}

                </div>
            `;
  });

document.getElementById(
    "chatModal"
).style.display = "flex";

requestAnimationFrame(() => {
    chatWindow.scrollTop = 0;
});
};

window.closeChat = function () {
  document.getElementById("chatModal").style.display = "none";
};

const aiSelections = [];

let transcriptViewed = false;
let transcriptOpenCount = 0;

/* AI auto-fill */

document.addEventListener("change", function (e) {
  if (!e.target.classList.contains("ai-checkbox")) {
    return;
  }

  const value = e.target.dataset.value;
  const target = e.target.dataset.target;

  if (e.target.checked) {
    if (!aiSelections.includes(value)) {
      aiSelections.push(value);
    }

    addAIFill(target, value);
  } else {
    removeAIFill(value);

    const index = aiSelections.indexOf(value);

    if (index > -1) {
      aiSelections.splice(index, 1);
    }
  }
  updateReviewSummary();
  updateManualEntryVisibility("tests-ai");
  updateManualEntryVisibility("management-ai");
});

function updateManualEntryVisibility(aiContainerId) {
  const manualId = aiContainerId.replace("-ai", "-manual");
  const manual = document.getElementById(manualId);
  const ai = document.getElementById(aiContainerId);

  if (!manual || !ai) return;

  const aiRows = [...ai.querySelectorAll(".dynamic-row[data-ai]")];
  const manualRows = [...manual.querySelectorAll(".dynamic-row")];

  // Restore any + button previously moved into an AI row.
  ai.querySelectorAll(".manual-add-button").forEach(button => {
    const homeRow = button._manualRow;
    if (homeRow && homeRow.isConnected) {
      homeRow.insertBefore(
        button,
        homeRow.querySelector("button")
      );
    }
  });

  manualRows.forEach(row => {
    const input = row.querySelector("input");
    if (!input) return;

    const isEmpty = input.value.trim() === "";

    // Hide empty manual rows only when AI rows exist.
    row.style.display =
      aiRows.length > 0 && isEmpty ? "none" : "";
  });

  if (aiRows.length === 0) return;

  // Find the empty manual row containing the + button.
  const emptyRow = manualRows.find(row => {
    const input = row.querySelector("input");
    return input && input.value.trim() === "";
  });

  if (!emptyRow) return;

  const addBtn = emptyRow.querySelector(".manual-add-button");
  if (!addBtn) return;

  // Remember where the button belongs.
  addBtn._manualRow = emptyRow;

  // Move + beside the last selected AI recommendation.
  const lastAIRow = aiRows[aiRows.length - 1];
  const deleteBtn = lastAIRow.querySelector("button");

  lastAIRow.insertBefore(addBtn, deleteBtn);
}

function addAIFill(containerId, value) {
  const container = document.getElementById(containerId);

  const exists = container.querySelector(`[data-ai="${value}"]`);

  if (exists) return;

  const row = document.createElement("div");

  row.className = "dynamic-row";
  row.dataset.ai = value;

row.innerHTML = `
    <input
        type="text"
        value="${value}"
        readonly
        class="ai-filled">
`;

  const deleteBtn = document.createElement("button");
deleteBtn.type = "button";
deleteBtn.textContent = "×";
deleteBtn.title = "Remove AI recommendation";
deleteBtn.setAttribute("aria-label", "Remove AI recommendation");
deleteBtn.className = "inline-add-btn";

deleteBtn.onclick = function () {
  // Uncheck all AI checkboxes for this recommendation.
  document.querySelectorAll(".ai-checkbox").forEach(checkbox => {
    if (checkbox.dataset.value === value) {
      checkbox.checked = false;
    }
  });

  // Remove the recommendation from AI tracking.
  const index = aiSelections.indexOf(value);

  if (index !== -1) {
    aiSelections.splice(index, 1);
  }

// Return any manual + buttons before removing AI rows.
document.querySelectorAll("[data-ai] .manual-add-button")
  .forEach(button => {
    const homeRow = button._manualRow;

    if (homeRow && homeRow.isConnected) {
      homeRow.appendChild(button);
    }
  });


  // Remove all displayed copies of this recommendation.
  document.querySelectorAll("[data-ai]").forEach(item => {
    if (item.dataset.ai === value) {
      item.remove();
    }
  });

// Refresh the review section and reposition the + button.
updateReviewSummary();
updateManualEntryVisibility("tests-ai");
updateManualEntryVisibility("management-ai");
};

row.appendChild(deleteBtn);
  container.appendChild(row);
  updateManualEntryVisibility(containerId);
}

function removeAIFill(value) {
  const stillChecked = [
    ...document.querySelectorAll(".ai-checkbox:checked"),
  ].some((checkbox) => checkbox.dataset.value === value);

  if (stillChecked) {
    return;
  }

  const item = document.querySelector('[data-ai="' + value + '"]');

  if (item) {
    item.remove();
  }
}

/* care option */

document.querySelectorAll(".care-btn").forEach((btn) => {
  btn.addEventListener("click", function () {
    document
      .querySelectorAll(".care-btn")
      .forEach((b) => b.classList.remove("selected"));

    this.classList.add("selected");

    updateReviewSummary();
    updateManualEntryVisibility("tests-ai");
updateManualEntryVisibility("management-ai");
  });
});

/* auto rows */

function addGrowingRow(containerId) {
  const row = document.createElement("div");

  row.className = "dynamic-row";

  const input = document.createElement("input");

  input.type = "text";

  input.addEventListener("blur", function () {
    const container = document.getElementById(containerId);

    const emptyRows = [...container.querySelectorAll("input")].filter(
      (i) => i.value.trim() === "",
    );

    if (input.value.trim() === "" && emptyRows.length > 1) {
      row.remove();
    }
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && input.value.trim() !== "") {
      e.preventDefault();

      const container = document.getElementById(containerId);

      const inputs = [...container.querySelectorAll("input")];

      const currentIndex = inputs.indexOf(input);

      const isLast = currentIndex === inputs.length - 1;

      if (isLast) {
        addGrowingRow(containerId);

        const updatedInputs = [...container.querySelectorAll("input")];

        updatedInputs[updatedInputs.length - 1]?.focus();
      }
    }
  });

  const addBtn = document.createElement("button");

  addBtn.type = "button";
  addBtn.className = "inline-add-btn manual-add-button";
  addBtn.textContent = "+";

addBtn.onclick = function () {
  const container = document.getElementById(containerId);

  // If + is beside an AI recommendation,
  // restore its manual input.
  if (addBtn._manualRow &&
      addBtn.parentElement !== addBtn._manualRow) {

    const manualRow = addBtn._manualRow;
    const input = manualRow.querySelector("input");

    manualRow.insertBefore(
      addBtn,
      manualRow.querySelector("button")
    );

    manualRow.style.display = "";
    input.style.display = "";
    input.focus();
    return;
  }

  const emptyInput = [...container.querySelectorAll("input")]
    .find(input => input.value.trim() === "");

  if (emptyInput) {
    emptyInput.style.display = "";
    emptyInput.parentElement.style.display = "";
    emptyInput.focus();
    return;
  }

  addGrowingRow(containerId);
};

 const deleteBtn = document.createElement("button");
deleteBtn.type = "button";
deleteBtn.textContent = "×";
deleteBtn.title = "Remove this response";
deleteBtn.setAttribute("aria-label", "Remove this response");
deleteBtn.className = "inline-add-btn";

deleteBtn.onclick = function () {
  const container = document.getElementById(containerId);

  if (container.querySelectorAll(".dynamic-row").length === 1) {
    input.value = "";
  } else {
    row.remove();
  }

  updateReviewSummary();
  updateManualEntryVisibility("tests-ai");
updateManualEntryVisibility("management-ai");

};

row.appendChild(input);
row.appendChild(addBtn);
row.appendChild(deleteBtn);
document.getElementById(containerId).appendChild(row);
}

document.addEventListener("input", updateReviewSummary);

document.addEventListener("change", updateReviewSummary);

updateReviewSummary();
addGrowingRow("diagnoses");
addGrowingRow("tests-manual");
addGrowingRow("management-manual");
updateManualEntryVisibility("tests-ai");
updateManualEntryVisibility("management-ai");
