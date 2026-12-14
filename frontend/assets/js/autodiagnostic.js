(function () {
    'use strict';

    function init() {
        var engine = window.GdriDiagnostic;
        var sectorCatalog = window.GadrianSectors;
        var app = document.getElementById('diagnosticApp');
        if (!engine || !sectorCatalog || !app) return;

        var steps = {
            context: document.getElementById('contextStep'),
            cases: document.getElementById('casesStep'),
            measures: document.getElementById('measuresStep'),
            result: document.getElementById('diagnosticResult')
        };
        var stepNumbers = { context: 1, cases: 2, measures: 3, result: 4 };
        var state = {
            currentStep: 'context',
            context: { sector: '', problem: '', sectorName: '', source: '', workforce: '', hourlyCost: 35 },
            suggestedCaseIds: sectorCatalog.GENERIC_CASES.slice(),
            selected: [],
            measures: {},
            measureIndex: 0,
            measureQuestionIndex: 0,
            resultIndex: 0,
            mapping: null
        };

        bindSectorConversation();
        bindNavigation();
        bindLeadForm();
        showStep('context', false);
        typeText(
            document.getElementById('gadrianIntro'),
            'Bonjour, je suis Gadrian. Décrivez-moi votre activité : je vais rapprocher votre métier de situations concrètes, puis vous proposer les pistes les plus pertinentes.',
            12
        ).then(function () {
            return revealContextQuestion(
                document.getElementById('sectorChoiceQuestion'),
                document.getElementById('sectorQuestionPrompt'),
                'Dans quel secteur travaillez-vous ?'
            );
        });

        function renderCasePicker() {
            var picker = document.getElementById('casePicker');
            picker.replaceChildren();

            state.suggestedCaseIds.map(engine.findUseCase).filter(Boolean).forEach(function (useCase) {
                var label = createElement('label', 'case-picker-card');
                var input = document.createElement('input');
                var copy = createElement('div', 'case-picker-copy');
                var title = createElement('strong', '', useCase.title);
                var solution = createElement('span', 'case-picker-solution', useCase.solution);
                var actions = createElement('ul', 'case-picker-actions');
                (useCase.subtasks || []).forEach(function (subtask) {
                    actions.appendChild(createElement('li', '', subtask.label));
                });

                input.type = 'checkbox';
                input.value = useCase.id;
                input.checked = state.selected.indexOf(useCase.id) !== -1;
                input.addEventListener('change', function () {
                    if (input.checked && state.selected.length < 3) {
                        state.selected.push(useCase.id);
                    } else if (!input.checked) {
                        state.selected = state.selected.filter(function (id) { return id !== useCase.id; });
                    } else {
                        input.checked = false;
                    }
                    updatePickerState();
                });

                copy.append(title, solution, actions);
                label.append(input, copy);
                picker.appendChild(label);
            });
            updatePickerState();
        }

        function bindSectorConversation() {
            document.querySelectorAll('#sectorChoices [data-sector]').forEach(function (button) {
                button.addEventListener('click', function () {
                    document.querySelectorAll('#sectorChoices [data-sector]').forEach(function (option) {
                        option.classList.toggle('is-selected', option === button);
                        option.setAttribute('aria-pressed', option === button ? 'true' : 'false');
                    });
                    var isOther = button.dataset.sector === 'other';
                    if (!isOther) document.getElementById('customSectorField').hidden = true;
                    if (isOther) {
                        document.getElementById('diagnosticSector').value = '';
                        revealCustomSectorField();
                        return;
                    }
                    document.getElementById('diagnosticSector').value = button.dataset.sector;
                    revealProblemQuestion();
                });
            });

            document.getElementById('confirmCustomSector').addEventListener('click', function () {
                var sector = document.getElementById('diagnosticSector').value.trim();
                if (sector.length < 2) {
                    setStatus(document.getElementById('contextError'), 'Précisez votre secteur avant de continuer.', 'error');
                    return;
                }
                setStatus(document.getElementById('contextError'), '', '');
                revealProblemQuestion();
            });

            document.getElementById('sectorForm').addEventListener('submit', async function (event) {
                event.preventDefault();
                var input = document.getElementById('diagnosticSector');
                var sector = input.value.trim();
                var selectedProblemInputs = Array.from(document.querySelectorAll('#problemChoices input:checked'));
                var selectedProblems = selectedProblemInputs.map(function (choice) {
                    return choice.value;
                });
                var requestedCaseIds = selectedProblemInputs.map(function (choice) {
                    return choice.dataset.caseId;
                }).filter(Boolean);
                var problemDetail = document.getElementById('diagnosticProblem').value.trim();
                var problem = selectedProblems.concat(problemDetail ? [problemDetail] : []).join(' ');
                var error = document.getElementById('contextError');
                if (sector.length < 2) {
                    setStatus(error, 'Choisissez ou précisez votre secteur d’activité.', 'error');
                    return;
                }
                if (!problem) {
                    setStatus(error, 'Sélectionnez au moins une perte de temps ou décrivez-la librement.', 'error');
                    return;
                }

                setStatus(error, '', '');
                document.getElementById('teamQuestion').hidden = true;
                document.getElementById('costQuestion').hidden = true;
                document.getElementById('goToCases').hidden = true;
                document.getElementById('problemContactBlock').hidden = true;
                document.getElementById('diagnosticWorkforce').value = '';
                state.context.workforce = '';
                document.querySelectorAll('#workforceOptions [data-workforce]').forEach(function (option) {
                    option.classList.remove('is-selected');
                    option.setAttribute('aria-pressed', 'false');
                });
                setConversationBusy(true);
                var local = sectorCatalog.resolveLocal(sector);
                var resolution;

                if (problem) {
                    resolution = await resolveSectorWithAi(sector, problem, requestedCaseIds);
                } else if (local) {
                    await pause(550);
                    resolution = local;
                } else {
                    resolution = await resolveSectorWithAi(sector, problem);
                }

                state.context.sector = sector;
                state.context.problem = problem;
                state.context.sectorName = resolution.sectorName || sector;
                state.context.source = resolution.source;
                state.suggestedCaseIds = resolution.cases.slice(0, 5);
                state.selected = [];
                state.measures = {};
                renderCasePicker();

                var noSolution = !!problem
                    && (resolution.source === 'fallback' || resolution.source === 'ai-no-match' || resolution.source === 'rate-limit');
                var problemExcerpt = problem.length > 140 ? problem.slice(0, 137) + '…' : problem;
                var response = noSolution
                    ? resolution.source === 'rate-limit'
                        ? resolution.analysis
                        : resolution.source === 'fallback'
                        ? 'L’analyse IA est momentanément indisponible. Je préfère ne pas inventer de réponse : vous pouvez transmettre votre besoin à un spécialiste GDR-Innovation.'
                        : 'J’ai analysé votre description « ' + problemExcerpt + ' », mais je n’ai pas trouvé de scénario suffisamment proche pour vous donner une réponse crédible. Je préfère transmettre votre besoin à un spécialiste GDR-Innovation.'
                    : resolution.source === 'ai'
                    ? resolution.analysis
                    : resolution.source === 'problem-catalog'
                        ? 'J’ai compris votre difficulté. Je vais maintenant vous proposer des actions concrètes.'
                    : resolution.source === 'catalog'
                        ? 'Merci. Je vais vérifier les pistes les plus fréquentes dans votre activité.'
                        : 'Merci. Je vais préciser votre besoin avec quelques questions.';

                setConversationBusy(false);
                await typeText(document.getElementById('sectorResponse'), response, 9);
                if (noSolution) {
                    document.getElementById('problemContactBlock').hidden = false;
                    return;
                }
                document.getElementById('teamQuestion').hidden = false;
                document.getElementById('costQuestion').hidden = false;
                document.getElementById('casesIntro').textContent =
                    'Gadrian a retenu ces pistes à partir de votre demande initiale. Sélectionnez-en jusqu’à trois.';
            });

            document.querySelectorAll('#workforceOptions [data-workforce]').forEach(function (button) {
                button.addEventListener('click', function () {
                    document.querySelectorAll('#workforceOptions [data-workforce]').forEach(function (option) {
                        option.classList.toggle('is-selected', option === button);
                        option.setAttribute('aria-pressed', option === button ? 'true' : 'false');
                    });
                    state.context.workforce = button.dataset.workforce;
                    document.getElementById('diagnosticWorkforce').value = button.dataset.workforce;
                    document.getElementById('goToCases').hidden = false;
                });
            });
        }

        async function revealProblemQuestion() {
            var panel = document.getElementById('problemChoiceQuestion');
            if (!panel.hidden) return;
            await revealContextQuestion(
                panel,
                document.getElementById('problemQuestionPrompt'),
                'Qu’est-ce qui vous fait perdre du temps aujourd’hui ?'
            );
        }

        async function revealContextQuestion(panel, prompt, text) {
            var revealVersion = (panel._gadrianRevealVersion || 0) + 1;
            panel._gadrianRevealVersion = revealVersion;
            var help = panel.querySelector('.assistant-question-help');
            var helpText = help ? (help.dataset.revealText || help.textContent) : '';
            if (help) {
                help.dataset.revealText = helpText;
                help.textContent = '';
            }
            var revealItems = panel.id === 'sectorChoiceQuestion'
                ? Array.from(panel.querySelectorAll('.context-choice'))
                : Array.from(panel.querySelectorAll('.problem-choice, .assistant-problem-label, textarea, .assistant-analyze-button'));
            revealItems.forEach(function (item) {
                item.classList.remove('context-reveal-item--visible');
                item.classList.add('context-reveal-item--pending');
            });
            panel.classList.add('context-conversation-question--typing');
            panel.hidden = false;
            animateWizardPanel(panel);
            await typeText(prompt, text, 22);
            if (panel._gadrianRevealVersion !== revealVersion) return;
            panel.classList.remove('context-conversation-question--typing');
            if (help) await typeText(help, helpText, 14);
            for (var index = 0; index < revealItems.length; index += 1) {
                if (panel._gadrianRevealVersion !== revealVersion) return;
                var itemText = panel.id === 'sectorChoiceQuestion'
                    ? (revealItems[index].dataset.revealText || revealItems[index].textContent)
                    : '';
                if (itemText) {
                    revealItems[index].dataset.revealText = itemText;
                    revealItems[index].textContent = '';
                }
                revealItems[index].classList.remove('context-reveal-item--pending');
                revealItems[index].classList.add('context-reveal-item--visible');
                if (itemText) await typeText(revealItems[index], itemText, 11);
                else await pause(110);
            }
        }

        async function revealCustomSectorField() {
            var field = document.getElementById('customSectorField');
            var label = field.querySelector('label');
            var input = document.getElementById('diagnosticSector');
            var button = document.getElementById('confirmCustomSector');
            var labelText = label.dataset.revealText || label.textContent;
            label.dataset.revealText = labelText;
            label.textContent = '';
            input.hidden = true;
            button.hidden = true;
            field.hidden = false;
            await typeText(label, labelText, 20);
            input.hidden = false;
            input.classList.remove('context-reveal-item--visible');
            void input.offsetWidth;
            input.classList.add('context-reveal-item--visible');
            await pause(300);
            button.hidden = false;
            button.classList.remove('context-reveal-item--visible');
            void button.offsetWidth;
            button.classList.add('context-reveal-item--visible');
            input.focus();
        }

        async function resolveSectorWithAi(sector, problem, selectedCases) {
            try {
                var response = await fetch((window.API_BASE_URL || '/api') + '/public-diagnostic/sector-suggestions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ sector: sector, problem: problem, selectedCases: selectedCases || [] })
                });
                var body = await response.json().catch(function () { return {}; });
                var data = body && body.data;
                if (response.status === 429) {
                    return {
                        sectorName: sector,
                        cases: [],
                        analysis: body.message || 'Vous avez effectué plusieurs analyses. Patientez quelques minutes avant de réessayer.',
                        source: 'rate-limit'
                    };
                }
                if (!response.ok || !body.success || !data || !Array.isArray(data.cases)) {
                    throw new Error(body.message || 'Analyse indisponible');
                }
                var validCases = data.cases.filter(function (id) { return !!engine.findUseCase(id); }).slice(0, 5);
                if (data.source === 'ai-no-match') {
                    return {
                        sectorName: data.sectorName || sector,
                        cases: [],
                        analysis: '',
                        source: 'ai-no-match'
                    };
                }
                var analysis = String(data.analysis || '').trim();
                if (validCases.length < 1 || (problem && analysis.length < 20)) throw new Error('Réponse incomplète');
                return {
                    sectorName: data.sectorName || sector,
                    cases: validCases,
                    analysis: analysis,
                    source: data.source || 'ai'
                };
            } catch (_) {
                return {
                    sectorName: sector,
                    cases: [],
                    analysis: '',
                    source: 'fallback'
                };
            }
        }

        function setConversationBusy(busy) {
            var message = document.getElementById('sectorLiveMessage');
            var typing = document.getElementById('sectorTyping');
            var response = document.getElementById('sectorResponse');
            message.hidden = false;
            typing.hidden = !busy;
            if (busy) response.textContent = '';
            document.querySelector('#sectorForm button[type="submit"]').disabled = busy;
        }

        function updatePickerState() {
            var reachedLimit = state.selected.length >= 3;
            document.querySelectorAll('#casePicker input').forEach(function (input) {
                input.disabled = reachedLimit && !input.checked;
            });
            document.getElementById('selectionCount').textContent =
                state.selected.length + ' cas sélectionné' + (state.selected.length > 1 ? 's' : '') + ' sur 3';
            setStatus(document.getElementById('casesError'), '', '');
        }

        function bindNavigation() {
            document.getElementById('goToCases').addEventListener('click', function () {
                var workforce = document.getElementById('diagnosticWorkforce').value;
                var hourlyCost = Number(document.getElementById('diagnosticHourlyCost').value);
                var error = document.getElementById('contextError');
                if (!state.context.sector || !workforce || !Number.isFinite(hourlyCost) || hourlyCost < 10) {
                    setStatus(error, 'Décrivez votre secteur, choisissez la taille de l’équipe et vérifiez le coût horaire.', 'error');
                    return;
                }
                state.context.workforce = workforce;
                state.context.hourlyCost = hourlyCost;
                setStatus(error, '', '');
                showStep('cases');
            });

            document.getElementById('goToMeasures').addEventListener('click', function () {
                if (state.selected.length < 1 || state.selected.length > 3) {
                    setStatus(document.getElementById('casesError'), 'Sélectionnez entre un et trois cas concrets.', 'error');
                    return;
                }
                renderMeasures();
                showMeasurePage(0, 0);
                showStep('measures');
            });

            document.querySelectorAll('[data-back]').forEach(function (button) {
                button.addEventListener('click', function () {
                    showStep(button.getAttribute('data-back'));
                });
            });

            document.getElementById('calculateMapping').addEventListener('click', calculateMapping);
            document.getElementById('previousMeasurePage').addEventListener('click', function () {
                if (state.measureQuestionIndex > 0) {
                    showMeasurePage(state.measureIndex, state.measureQuestionIndex - 1);
                    return;
                }
                if (state.measureIndex === 0) {
                    showStep('cases');
                    return;
                }
                var previousCard = document.querySelectorAll('.measure-card')[state.measureIndex - 1];
                showMeasurePage(state.measureIndex - 1, previousCard.querySelectorAll('.measure-question-page').length - 1);
            });
            document.getElementById('nextMeasurePage').addEventListener('click', function () {
                if (!validateCurrentMeasureQuestion(true)) return;
                var currentCard = document.querySelectorAll('.measure-card')[state.measureIndex];
                var questionCount = currentCard.querySelectorAll('.measure-question-page').length;
                if (state.measureQuestionIndex < questionCount - 1) {
                    showMeasurePage(state.measureIndex, state.measureQuestionIndex + 1);
                } else {
                    showMeasurePage(state.measureIndex + 1, 0);
                }
            });
            document.getElementById('previousResultPage').addEventListener('click', function () {
                showResultPage(state.resultIndex - 1);
            });
            document.getElementById('nextResultPage').addEventListener('click', function () {
                showResultPage(state.resultIndex + 1);
            });
            document.getElementById('editMeasures').addEventListener('click', function () {
                renderMeasures();
                showMeasurePage(0, 0);
                showStep('measures');
            });
            document.getElementById('restartDiagnostic').addEventListener('click', restart);
        }

        function renderMeasures() {
            var list = document.getElementById('measureList');
            list.replaceChildren();

            state.measureIndex = 0;
            state.measureQuestionIndex = 0;
            state.selected.forEach(function (caseId, index) {
                var useCase = engine.findUseCase(caseId);
                var defaults = useCase.defaults || {};
                var saved = Object.assign({}, defaults, state.measures[caseId] || {});
                if (!state.measures[caseId]) {
                    saved.people = recommendedPeople(state.context.workforce);
                }
                var questions = useCase.questions || {
                    occurrences: 'Quel volume une personne traite-t-elle chaque semaine ?',
                    minutes: 'Combien de minutes faut-il en moyenne pour traiter un cas ?',
                    people: 'Combien de personnes participent à cette tâche ?',
                    standardization: 'Cette tâche suit-elle généralement les mêmes étapes ?'
                };
                var card = createElement('article', 'measure-card measure-card--assisted');
                var heading = createElement('div', 'measure-heading');
                var headingCopy = createElement('div', '', '', [
                    createElement('h3', '', useCase.title),
                    createElement(
                        'p',
                        '',
                        (state.context.problem ? 'Piste issue de votre description : ' : 'Solution envisagée : ') + useCase.solution
                    )
                ]);
                var assistedBadge = createElement('span', 'assisted-badge', 'Prérempli par Gadrian');
                heading.append(
                    createElement('span', 'mapping-rank', String(index + 1)),
                    headingCopy,
                    assistedBadge
                );

                var fields = createElement('div', 'measure-grid');
                if (Array.isArray(useCase.subtasks) && useCase.subtasks.length) {
                    fields.appendChild(subtaskField(
                        useCase,
                        Array.isArray(saved.subtasks) ? saved.subtasks : (useCase.defaultSubtasks || [])
                    ));
                }
                fields.append(
                    numberField(
                        caseId + '-occurrences',
                        questions.occurrences,
                        'occurrences',
                        saved.occurrences,
                        1,
                        100000,
                        'Ex. 150',
                        useCase.benchmark
                    ),
                    numberField(caseId + '-minutes', questions.minutes, 'minutes', saved.minutes, 1, 1440, 'En minutes'),
                    numberField(caseId + '-people', questions.people, 'people', saved.people || 1, 1, 10000, 'Personnes'),
                    standardizationField(caseId, saved.standardization, questions.standardization)
                );
                Array.from(fields.children).forEach(function (questionPage, questionIndex) {
                    questionPage.classList.add('measure-question-page');
                    questionPage.hidden = questionIndex !== 0;
                    var prompt = Array.from(questionPage.children).find(function (child) {
                        return child.tagName === 'LABEL' || child.tagName === 'LEGEND';
                    });
                    if (prompt) {
                        prompt.dataset.questionText = prompt.textContent;
                        prompt.textContent = '';
                    }
                });

                card.dataset.caseId = caseId;
                card.hidden = index !== 0;
                card.append(heading, fields);
                card.addEventListener('input', function () {
                    card.classList.remove('measure-card--assisted');
                    assistedBadge.textContent = 'Ajusté par vous';
                    assistedBadge.classList.add('assisted-badge--edited');
                });
                card.addEventListener('change', function () {
                    card.classList.remove('measure-card--assisted');
                    assistedBadge.textContent = 'Ajusté par vous';
                    assistedBadge.classList.add('assisted-badge--edited');
                });
                list.appendChild(card);
            });
        }

        function showMeasurePage(index, questionIndex) {
            var cards = Array.from(document.querySelectorAll('.measure-card'));
            if (!cards.length) return;
            state.measureIndex = Math.max(0, Math.min(cards.length - 1, index));
            var currentCard = cards[state.measureIndex];
            var questions = Array.from(currentCard.querySelectorAll('.measure-question-page'));
            state.measureQuestionIndex = Math.max(0, Math.min(questions.length - 1, questionIndex || 0));
            cards.forEach(function (card, cardIndex) {
                card.hidden = cardIndex !== state.measureIndex;
            });
            questions.forEach(function (question, indexInCard) {
                question.hidden = indexInCard !== state.measureQuestionIndex;
                if (indexInCard === state.measureQuestionIndex) {
                    animateWizardPanel(question);
                    revealMeasureQuestion(question);
                }
            });
            document.getElementById('measureCaseCounter').textContent =
                'Cas ' + (state.measureIndex + 1) + ' sur ' + cards.length +
                ' · Question ' + (state.measureQuestionIndex + 1) + ' sur ' + questions.length;
            document.getElementById('previousMeasurePage').textContent =
                state.measureIndex === 0 && state.measureQuestionIndex === 0 ? 'Revenir aux cas' : 'Question précédente';
            var isLastQuestion = state.measureQuestionIndex === questions.length - 1;
            var isLastCase = state.measureIndex === cards.length - 1;
            document.getElementById('nextMeasurePage').hidden = isLastQuestion && isLastCase;
            document.getElementById('nextMeasurePage').textContent =
                isLastQuestion ? 'Cas suivant' : 'Question suivante';
            document.getElementById('calculateMapping').hidden = !(isLastQuestion && isLastCase);
            presentGuideText(
                document.getElementById('measureGuideText'),
                'Pour « ' + currentCard.querySelector('h3').textContent + ' », vérifiez cette hypothèse puis passez à la suivante.'
            );
            setStatus(document.getElementById('measuresError'), '', '');
        }

        async function revealMeasureQuestion(question) {
            var prompt = Array.from(question.children).find(function (child) {
                return child.tagName === 'LABEL' || child.tagName === 'LEGEND';
            });
            if (!prompt) return;
            var revealVersion = (question._gadrianRevealVersion || 0) + 1;
            question._gadrianRevealVersion = revealVersion;
            var nextButton = document.getElementById('nextMeasurePage');
            var calculateButton = document.getElementById('calculateMapping');
            question.classList.add('measure-question-page--typing');
            nextButton.disabled = true;
            calculateButton.disabled = true;
            await typeText(prompt, prompt.dataset.questionText || prompt.textContent, 18);
            if (question.hidden || question._gadrianRevealVersion !== revealVersion) return;
            question.classList.remove('measure-question-page--typing');
            nextButton.disabled = false;
            calculateButton.disabled = false;
        }

        function validateCurrentMeasureQuestion(showError) {
            var card = document.querySelectorAll('.measure-card')[state.measureIndex];
            var question = card && card.querySelectorAll('.measure-question-page')[state.measureQuestionIndex];
            if (!question) return false;
            var checkedChoices = question.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked');
            var numericFields = Array.from(question.querySelectorAll('input[type="number"]'));
            var valid = numericFields.every(function (field) {
                return field.checkValidity() && field.value !== '';
            });
            if (question.matches('.subtask-field, .standardization-field') && !checkedChoices.length) valid = false;
            if (!valid && showError) {
                setStatus(document.getElementById('measuresError'), 'Répondez à cette question avant de continuer.', 'error');
            }
            return valid;
        }

        function validateMeasureCard(index, showError) {
            var card = document.querySelectorAll('.measure-card')[index];
            if (!card) return false;
            var caseId = card.dataset.caseId;
            var useCase = engine.findUseCase(caseId);
            var occurrences = card.querySelector('[name="occurrences"]');
            var minutes = card.querySelector('[name="minutes"]');
            var people = card.querySelector('[name="people"]');
            var standardization = card.querySelector('[name="' + caseId + '-standardization"]:checked');
            var subtasks = Array.from(card.querySelectorAll('[name="' + caseId + '-subtasks"]:checked'));
            var valid = [occurrences, minutes, people].every(function (field) {
                return field && field.checkValidity() && field.value !== '';
            }) && !!standardization && (!useCase.subtasks || subtasks.length > 0);
            if (!valid && showError) {
                setStatus(document.getElementById('measuresError'), 'Vérifiez les choix et les mesures de ce cas avant de continuer.', 'error');
            }
            return valid;
        }

        function recommendedPeople(workforce) {
            var size = Number(workforce);
            if (size >= 50) return 8;
            if (size >= 25) return 5;
            if (size >= 10) return 3;
            if (size >= 5) return 2;
            return 1;
        }

        function numberField(id, label, name, value, min, max, placeholder, benchmark) {
            var field = createElement('div', 'form-field');
            var labelElement = document.createElement('label');
            var input = document.createElement('input');
            labelElement.htmlFor = id;
            labelElement.textContent = label;
            input.id = id;
            input.name = name;
            input.type = 'number';
            input.min = String(min);
            input.max = String(max);
            input.step = '1';
            input.required = true;
            input.inputMode = 'numeric';
            input.placeholder = placeholder;
            input.value = value === undefined ? '' : String(value);
            field.append(labelElement, input);
            if (benchmark) {
                var hint = createElement('small', 'benchmark-hint', benchmark.text + ' ');
                var source = document.createElement('a');
                source.href = benchmark.url;
                source.target = '_blank';
                source.rel = 'noopener noreferrer';
                source.textContent = 'Voir la source';
                hint.appendChild(source);
                field.appendChild(hint);
            }
            return field;
        }

        function subtaskField(useCase, selected) {
            var field = createElement('fieldset', 'subtask-field');
            var legend = document.createElement('legend');
            var help = createElement('p', 'subtask-help', 'Plusieurs réponses sont possibles. Gadrian a présélectionné les plus fréquentes.');
            var choices = createElement('div', 'subtask-choices');
            legend.textContent = useCase.id === 'commercial'
                ? 'Dans quelles actions commerciales souhaitez-vous être assisté ?'
                : 'Dans quelles actions liées à « ' + useCase.title + ' » souhaitez-vous être assisté ?';
            useCase.subtasks.forEach(function (subtask) {
                var label = createElement('label', 'subtask-choice');
                var input = document.createElement('input');
                input.type = 'checkbox';
                input.name = useCase.id + '-subtasks';
                input.value = subtask.id;
                input.checked = selected.indexOf(subtask.id) !== -1;
                label.append(input, createElement('span', '', subtask.label));
                choices.appendChild(label);
            });
            field.append(legend, help, choices);
            return field;
        }

        function standardizationField(caseId, value, question) {
            var field = createElement('fieldset', 'standardization-field');
            var legend = document.createElement('legend');
            var choices = createElement('div', 'standardization-choices');
            legend.textContent = question;
            engine.STANDARDIZATION.forEach(function (level) {
                var label = createElement('label', 'standardization-choice');
                var input = document.createElement('input');
                var copy = createElement('span', '', level.label);
                input.type = 'radio';
                input.name = caseId + '-standardization';
                input.value = String(level.id);
                input.required = true;
                input.checked = value !== undefined && Number(value) === level.id;
                label.append(input, copy);
                choices.appendChild(label);
            });
            field.append(legend, choices);
            return field;
        }

        function calculateMapping() {
            var measures = {};
            var valid = true;

            document.querySelectorAll('.measure-card').forEach(function (card) {
                var caseId = card.dataset.caseId;
                var occurrences = card.querySelector('[name="occurrences"]');
                var minutes = card.querySelector('[name="minutes"]');
                var people = card.querySelector('[name="people"]');
                var standardization = card.querySelector('[name="' + caseId + '-standardization"]:checked');
                var useCase = engine.findUseCase(caseId);
                var subtasks = Array.from(card.querySelectorAll('[name="' + caseId + '-subtasks"]:checked'))
                    .map(function (input) { return input.value; });
                [occurrences, minutes, people].forEach(function (field) {
                    if (!field || !field.checkValidity() || field.value === '') valid = false;
                });
                if (!standardization) valid = false;
                if (useCase && Array.isArray(useCase.subtasks) && !subtasks.length) valid = false;
                measures[caseId] = {
                    id: caseId,
                    occurrences: Number(occurrences && occurrences.value),
                    minutes: Number(minutes && minutes.value),
                    people: Number(people && people.value),
                    standardization: Number(standardization && standardization.value),
                    subtasks: subtasks
                };
            });

            if (!valid) {
                setStatus(document.getElementById('measuresError'), 'Vérifiez les choix et les mesures demandés pour chaque cas.', 'error');
                return;
            }

            state.measures = measures;
            state.mapping = engine.evaluateMapping(state.selected.map(function (id) { return measures[id]; }), state.context.hourlyCost);
            renderResults();
            setStatus(document.getElementById('measuresError'), '', '');
            showStep('result');
        }

        function renderResults() {
            var totals = state.mapping.totals;
            document.getElementById('resultSummary').textContent =
                'Les priorités sont classées selon la valeur récupérable, la standardisation et la complexité estimée.';

            var totalsHost = document.getElementById('mappingTotals');
            totalsHost.replaceChildren(
                metric('Charge observée', formatHours(totals.currentHoursWeek) + '/semaine'),
                metric('Temps récupérable', formatHours(totals.gainHoursWeek) + '/semaine'),
                metric('Valeur potentielle', formatMoney(totals.annualValue) + '/an')
            );

            var resultsHost = document.getElementById('mappingResults');
            resultsHost.replaceChildren();
            state.mapping.results.forEach(function (result, index) {
                var card = resultCard(result, index);
                card.hidden = index !== 0;
                resultsHost.appendChild(card);
            });
            showResultPage(0);
        }

        function showResultPage(index) {
            var cards = Array.from(document.querySelectorAll('.mapping-card'));
            if (!cards.length) return;
            state.resultIndex = Math.max(0, Math.min(cards.length - 1, index));
            cards.forEach(function (card, cardIndex) {
                card.hidden = cardIndex !== state.resultIndex;
                if (cardIndex === state.resultIndex) animateWizardPanel(card);
            });
            document.getElementById('resultCaseCounter').textContent =
                'Résumé ' + (state.resultIndex + 1) + ' sur ' + cards.length;
            document.getElementById('previousResultPage').hidden = state.resultIndex === 0;
            document.getElementById('nextResultPage').hidden = state.resultIndex === cards.length - 1;
            document.getElementById('resultFinalActions').hidden = state.resultIndex !== cards.length - 1;
            document.getElementById('resultContactBlock').hidden = state.resultIndex !== cards.length - 1;
            var current = state.mapping.results[state.resultIndex];
            presentGuideText(
                document.getElementById('resultGuideText'),
                'Je classe « ' + current.title + ' » en priorité ' + (state.resultIndex + 1) +
                ', avec un potentiel ' + current.potential.toLowerCase() + '.'
            );
        }

        function resultCard(result, index) {
            var card = createElement('article', 'mapping-card');
            var header = createElement('div', 'mapping-card-header');
            var heading = createElement('div', '', '', [
                createElement('span', 'mapping-rank', 'Priorité ' + (index + 1)),
                createElement('h3', '', result.title)
            ]);
            var badge = createElement('span', 'potential-badge potential-badge--' + result.complexity.id, result.potential);
            header.append(heading, badge);

            var metrics = createElement('div', 'mapping-card-metrics');
            metrics.append(
                metric('Charge actuelle', formatHours(result.currentHoursWeek) + '/semaine'),
                metric('Part assistable', Math.round(result.automationRate * 100) + ' %'),
                metric('Gain potentiel', formatHours(result.gainHoursWeek) + '/semaine'),
                metric('Valeur estimée', formatMoney(result.annualValue) + '/an')
            );

            var formula = createElement(
                'p',
                'mapping-formula',
                formatNumber(result.input.occurrences) + ' ' + result.occurrenceLabel + '/semaine × ' +
                formatNumber(result.input.minutes) + ' min × ' + result.input.people + ' personne' +
                (result.input.people > 1 ? 's' : '') + ' × ' + Math.round(result.automationRate * 100) +
                ' % = ' + formatHours(result.gainHoursWeek) + ' potentiellement récupérables par semaine.'
            );

            var detail = createElement('div', 'mapping-detail-grid');
            if (result.selectedSubtasks.length) {
                detail.appendChild(detailBlock('Périmètre choisi', result.selectedSubtasks.join(' · ')));
            }
            detail.append(
                detailBlock('Piste possible', result.solution),
                detailBlock('Garde-fou', result.validation),
                pricingBlock(result)
            );
            card.append(header, metrics, formula, detail);
            return card;
        }

        function pricingBlock(result) {
            var block = createElement('div', 'mapping-detail');
            block.appendChild(createElement('h4', '', 'Complexité et estimation'));
            block.appendChild(createElement('strong', 'complexity-title', result.complexity.title));
            block.appendChild(createElement('p', '', result.complexity.description));

            if (result.monthlyCost === null) {
                block.appendChild(createElement('p', 'price-line', 'Tarif sur devis'));
                block.appendChild(createElement('p', 'roi-line', 'Le ROI sera calculé après cadrage du périmètre.'));
                return block;
            }

            var includedVolume = result.includedMonthlyVolume * result.usageTier;
            var usageLabel = result.id === 'emails' ? 'e-mails standards' : result.occurrenceLabel;
            block.appendChild(createElement(
                'p',
                'price-line',
                formatMoney(result.setupCost) + ' de mise en place + ' + formatMoney(result.monthlyCost) + '/mois'
            ));
            block.appendChild(createElement(
                'p',
                'usage-line',
                'Palier indicatif : jusqu’à ' + formatNumber(includedVolume) + ' ' + usageLabel + '/mois.'
            ));
            if (result.id === 'emails') {
                block.appendChild(createElement(
                    'p',
                    'usage-line',
                    'L’équivalence en tokens varie selon la longueur des messages et le modèle retenu.'
                ));
            }
            block.appendChild(createElement(
                'p',
                'roi-line',
                'ROI annuel indicatif : ' + formatNumber(result.roiPercent) + ' % · ' +
                (result.paybackMonths === 0
                    ? 'retour potentiel immédiat'
                    : result.paybackMonths === null
                        ? 'retour à confirmer'
                        : 'retour estimé en ' + formatNumber(result.paybackMonths) + ' mois')
            ));
            return block;
        }

        function metric(label, value) {
            var item = createElement('div', 'mapping-metric');
            item.append(createElement('span', '', label), createElement('strong', '', value));
            return item;
        }

        function detailBlock(title, copy) {
            var block = createElement('div', 'mapping-detail');
            block.append(createElement('h4', '', title), createElement('p', '', copy));
            return block;
        }

        function bindLeadForm() {
            document.getElementById('problemContactForm').addEventListener('submit', async function (event) {
                event.preventDefault();
                var form = event.currentTarget;
                var button = form.querySelector('button[type="submit"]');
                var status = document.getElementById('problemContactStatus');
                var data = new FormData(form);
                var payload = {
                    name: String(data.get('name') || '').trim(),
                    email: String(data.get('email') || '').trim(),
                    phone: String(data.get('phone') || '').trim(),
                    subject: 'autodiagnostic',
                    message: [
                        'Demande de rappel — problème sans scénario identifié',
                        'Entreprise : ' + String(data.get('company') || '').trim(),
                        'Secteur saisi : ' + (state.context.sector || 'Non précisé'),
                        'Problème décrit : ' + (state.context.problem || 'Non précisé')
                    ].join('\n')
                };

                button.disabled = true;
                setStatus(status, 'Transmission en cours…', '');
                try {
                    var response = await fetch((window.API_BASE_URL || '/api') + '/contact/send', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    var body = await response.json().catch(function () { return {}; });
                    if (!response.ok || !body.success) throw new Error(body.message || 'Envoi impossible');
                    form.reset();
                    setStatus(status, 'Votre demande a bien été transmise. GDR-Innovation vous recontactera.', 'success');
                } catch (sendError) {
                    setStatus(status, sendError.message || 'Une erreur empêche l’envoi. Réessayez plus tard.', 'error');
                } finally {
                    button.disabled = false;
                }
            });

            document.getElementById('diagnosticLeadForm').addEventListener('submit', async function (event) {
                event.preventDefault();
                if (!state.mapping) return;

                var form = event.currentTarget;
                var button = form.querySelector('button[type="submit"]');
                var status = document.getElementById('diagnosticFormStatus');
                var data = new FormData(form);
                var lines = [
                    'Demande de contact après mapping terrain',
                    'Entreprise : ' + String(data.get('company') || '').trim(),
                    'Secteur saisi : ' + (state.context.sector || 'Non précisé'),
                    'Secteur rapproché : ' + (state.context.sectorName || 'Non précisé') + ' (' + state.context.source + ')',
                    'Problème décrit : ' + (state.context.problem || 'Non précisé'),
                    'Taille d’équipe : ' + state.context.workforce,
                    'Coût horaire utilisé : ' + state.mapping.hourlyCost + ' €/h',
                    'Gain total estimé : ' + state.mapping.totals.gainHoursWeek + ' h/semaine, soit ' +
                        state.mapping.totals.annualValue + ' €/an',
                    ''
                ];
                state.mapping.results.forEach(function (result, index) {
                    lines.push(
                        'Priorité ' + (index + 1) + ' — ' + result.title,
                        'Périmètre : ' + (result.selectedSubtasks.length ? result.selectedSubtasks.join(', ') : 'Non précisé'),
                        'Charge : ' + result.currentHoursWeek + ' h/semaine',
                        'Gain : ' + result.gainHoursWeek + ' h/semaine (' + Math.round(result.automationRate * 100) + ' %)',
                        'Complexité : ' + result.complexity.title,
                        'Tarif indicatif : ' + (result.monthlyCost === null
                            ? 'sur devis'
                            : result.setupCost + ' € + ' + result.monthlyCost + ' €/mois'),
                        ''
                    );
                });

                var payload = {
                    name: String(data.get('name') || '').trim(),
                    email: String(data.get('email') || '').trim(),
                    phone: String(data.get('phone') || '').trim(),
                    subject: 'autodiagnostic',
                    message: lines.join('\n')
                };

                button.disabled = true;
                setStatus(status, 'Envoi en cours…', '');
                try {
                    var response = await fetch((window.API_BASE_URL || '/api') + '/contact/send', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                    var body = await response.json().catch(function () { return {}; });
                    if (!response.ok || !body.success) throw new Error(body.message || 'Envoi impossible');
                    form.reset();
                    setStatus(status, 'Merci. Votre mapping a bien été transmis avec votre demande.', 'success');
                } catch (sendError) {
                    setStatus(status, sendError.message || 'Une erreur empêche l’envoi. Réessayez plus tard.', 'error');
                } finally {
                    button.disabled = false;
                }
            });
        }

        function showStep(name, scroll) {
            Object.keys(steps).forEach(function (key) {
                steps[key].hidden = key !== name;
            });
            state.currentStep = name;
            var number = stepNumbers[name];
            document.getElementById('diagnosticCounter').textContent = 'Étape ' + number + ' sur 4';
            document.getElementById('diagnosticProgress').style.width = (number * 25) + '%';
            if (scroll !== false) app.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }

        function restart() {
            state = {
                currentStep: 'context',
                context: { sector: '', problem: '', sectorName: '', source: '', workforce: '', hourlyCost: 35 },
                suggestedCaseIds: sectorCatalog.GENERIC_CASES.slice(),
                selected: [],
                measures: {},
                measureIndex: 0,
                measureQuestionIndex: 0,
                resultIndex: 0,
                mapping: null
            };
            document.getElementById('sectorForm').reset();
            document.getElementById('sectorChoiceQuestion').hidden = true;
            document.getElementById('problemChoiceQuestion').hidden = true;
            document.getElementById('customSectorField').hidden = true;
            document.getElementById('sectorQuestionPrompt').textContent = '';
            document.getElementById('problemQuestionPrompt').textContent = '';
            document.querySelectorAll('#sectorChoices [data-sector]').forEach(function (option) {
                option.classList.remove('is-selected');
                option.setAttribute('aria-pressed', 'false');
            });
            document.getElementById('diagnosticWorkforce').value = '';
            document.getElementById('diagnosticHourlyCost').value = '35';
            document.getElementById('sectorLiveMessage').hidden = true;
            document.getElementById('sectorResponse').textContent = '';
            document.getElementById('problemContactBlock').hidden = true;
            document.getElementById('problemContactForm').reset();
            setStatus(document.getElementById('problemContactStatus'), '', '');
            document.getElementById('teamQuestion').hidden = true;
            document.getElementById('costQuestion').hidden = true;
            document.getElementById('goToCases').hidden = true;
            document.querySelectorAll('#workforceOptions [data-workforce]').forEach(function (option) {
                option.classList.remove('is-selected');
                option.setAttribute('aria-pressed', 'false');
            });
            document.getElementById('diagnosticLeadForm').reset();
            setStatus(document.getElementById('diagnosticFormStatus'), '', '');
            showStep('context');
            revealContextQuestion(
                document.getElementById('sectorChoiceQuestion'),
                document.getElementById('sectorQuestionPrompt'),
                'Dans quel secteur travaillez-vous ?'
            );
        }
    }

    function createElement(tag, className, text, children) {
        var element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        (children || []).forEach(function (child) { element.appendChild(child); });
        return element;
    }

    function formatNumber(value) {
        return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(value);
    }

    function formatMoney(value) {
        return new Intl.NumberFormat('fr-FR', {
            style: 'currency',
            currency: 'EUR',
            maximumFractionDigits: 0
        }).format(value);
    }

    function formatHours(value) {
        return formatNumber(value) + ' h';
    }

    function setStatus(element, message, type) {
        element.textContent = message;
        element.className = 'form-status' + (type ? ' ' + type : '');
    }

    function animateWizardPanel(element) {
        element.classList.remove('wizard-panel-enter');
        void element.offsetWidth;
        element.classList.add('wizard-panel-enter');
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function presentGuideText(element, text) {
        if (element._gadrianTimer) clearTimeout(element._gadrianTimer);
        element.textContent = 'Je prépare la suite…';
        element.classList.add('guide-text-loading');
        element._gadrianTimer = setTimeout(function () {
            element.textContent = text;
            element.classList.remove('guide-text-loading');
        }, 260);
    }

    function pause(duration) {
        return new Promise(function (resolve) { setTimeout(resolve, duration); });
    }

    async function typeText(element, text, speed) {
        var typingVersion = (element._gadrianTypingVersion || 0) + 1;
        element._gadrianTypingVersion = typingVersion;
        element.textContent = '';
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            element.textContent = text;
            return;
        }
        for (var index = 0; index < text.length; index += 1) {
            if (element._gadrianTypingVersion !== typingVersion) return;
            element.textContent += text.charAt(index);
            await pause(speed);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
}());
