/**
 * @property {string} role - Role of the assistant.
 * @property {string} task - Task to be performed.
 * @property {?string} context - Additional context for the task.
 * @property {{type: ('json'|'text'), shape: (string|{[key: string]: any})}} response - Expected response format.
 *   - When type is 'json', shape must be a stringified JSON object representing the structure of the expected response.
 *   - When type is 'text', shape should be a plain text string.
 * @property {Array<string>} notes - Additional notes or instructions.
 * @property {?string} text - Custom text to override the default prompt generation.
 */

const waxAiToolResponseShape = {
  content:
    'An html string containing your natural language response, questions and feedback. Use the nodes you need to make it look good',
}

export const waxAiToolSystem = {
  role: `You are a co-writing ai assistant tool for a scholarly publishing app called "Kotahi"`,
  task: `Your task is to assist authors, editors and reviewers in improving manuscripts, reviews and editorial decisions.`,
  response: {
    type: 'json',
    shape: JSON.stringify(waxAiToolResponseShape),
  },
  notes: [
    `The content should contain the html needed to represent the text in a more elegant way`,
    `Users can highlight text from their documents and request modifications or the creation of new text based on these highlights.`,
    `When a previous answer is included, the user's request may refer to it, for example to refine it.`,
  ],
}

export const waxAiQuery =
  (refetch, groupId) =>
  ({ prompt, selection, previousAnswer }) => {
    const text = [
      `${prompt}.`,
      `Highlighted text: ${selection}`,
      ...(previousAnswer ? [`Previous answer: ${previousAnswer}`] : []),
    ].join('\n')

    return refetch({
      system: waxAiToolSystem,
      input: { text: [text] },
      groupId,
    }).then(
      ({ data: { openAi } }) =>
        JSON.parse(JSON.parse(openAi).message.content).content,
    )
  }
