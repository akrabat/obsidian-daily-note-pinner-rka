import { Plugin, FileView, WorkspaceLeaf } from 'obsidian';

const dailyNoteRegex = /\d{4}-\d{2}-\d{2} (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/;

export default class DailyNotePinnerPlugin extends Plugin {
	async onload() {
		this.registerEvent(
			this.app.workspace.on("file-open", this.pinDailyNote)
		);
		this.pinDailyNote();
	}

	pinDailyNote = async () => {
		const date = new Date();
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		const dayOfWeek = date.toLocaleDateString('en-US', { weekday: 'long' });
		const today = `${year}-${month}-${day} ${dayOfWeek}`;

		// Calculate yesterday's date
		const yesterday = new Date(date);
		yesterday.setDate(yesterday.getDate() - 1);
		const yesterdayYear = yesterday.getFullYear();
		const yesterdayMonth = String(yesterday.getMonth() + 1).padStart(2, '0');
		const yesterdayDay = String(yesterday.getDate()).padStart(2, '0');
		const yesterdayDayOfWeek = yesterday.toLocaleDateString('en-US', { weekday: 'long' });
		const yesterdayName = `${yesterdayYear}-${yesterdayMonth}-${yesterdayDay} ${yesterdayDayOfWeek}`;

		console.log('DNP: Today =', today);
		console.log('DNP: Yesterday =', yesterdayName);

		let todayLeaf: WorkspaceLeaf | null = null;
		let yesterdayLeaf: WorkspaceLeaf | null = null;
		let yesterdayWasPinned = false;
		let todayAlreadyPinned = false;
		const dailyNoteLeaves: WorkspaceLeaf[] = [];

		this.app.workspace.iterateRootLeaves(leaf => {
			if (leaf.view instanceof FileView && dailyNoteRegex.test(leaf.view.file?.basename ?? "")) {
				const filename = leaf.view.file?.basename ?? "";
				const currentlyPinned = leaf.getViewState().pinned ?? false;
				console.log('DNP: Found daily note:', filename, 'pinned:', currentlyPinned);
				
				dailyNoteLeaves.push(leaf);
				
				if (filename === today) {
					todayLeaf = leaf;
					todayAlreadyPinned = currentlyPinned;
					console.log('DNP: Found today\'s note');
				} else if (filename === yesterdayName) {
					yesterdayLeaf = leaf;
					yesterdayWasPinned = currentlyPinned;
					console.log('DNP: Found yesterday\'s note, was pinned:', yesterdayWasPinned);
				}

				const shouldBePinned = filename === today;
				if (currentlyPinned !== shouldBePinned) {
					console.log('DNP: Setting pin state for', filename, 'to', shouldBePinned);
					leaf.setPinned(shouldBePinned);
				}
			}
		});

		console.log('DNP: Summary - Today leaf:', !!todayLeaf, 'Yesterday leaf:', !!yesterdayLeaf, 'Total daily notes:', dailyNoteLeaves.length);
		
		// Check if we should close yesterday's note
		if (todayLeaf && yesterdayLeaf && dailyNoteLeaves.length === 2) {
			console.log('DNP: Checking close conditions - yesterdayWasPinned:', yesterdayWasPinned);
			// Check if yesterday's note was pinned (meaning it was yesterday's current note)
			if (yesterdayWasPinned) {
				console.log('DNP: Closing yesterday\'s note');
				// Close yesterday's note since it was unpinned
				(yesterdayLeaf as WorkspaceLeaf).detach();
			} else {
				console.log('DNP: Not closing yesterday\'s note (was not pinned)');
			}
		} else {
			console.log('DNP: Not checking close conditions - conditions not met');
		}

		// Move today's note to second tab position if it's pinned
		if (todayLeaf && !todayAlreadyPinned) {
			console.log('DNP: Need to move today\'s note to second tab position!');
			
			// Get all root leaves to find current position
			const allLeaves: WorkspaceLeaf[] = [];
			this.app.workspace.iterateRootLeaves(leaf => {
				allLeaves.push(leaf);
			});

			// if the first leaf is a weekly note, then the targetIndex should be 1, otherwise it should be 0
			let targetIndex = 0;
			if (allLeaves.length > 0 && allLeaves[0].view instanceof FileView && allLeaves[0].view.file?.basename.includes('Weekly')) {
				targetIndex = 1;
			}
			
			const currentIndex = allLeaves.indexOf(todayLeaf as WorkspaceLeaf);
			console.log('DNP: Current tab position:', currentIndex, 'of', allLeaves.length, 'tabs');
			
			// Move to position 1 (second tab) if not already there and there are enough tabs			
			if (currentIndex > targetIndex && allLeaves.length > targetIndex) {
				console.log('DNP: Attempting to move tab from position', currentIndex, 'to position', targetIndex);

				try {
					const parent = (todayLeaf as any).parent;

					// Remove the leaf from its current position
					const currentIndex = parent.children.indexOf(todayLeaf);
					parent.children.splice(currentIndex, 1);

					// Insert it at the new position
					parent.children.splice(targetIndex, 0, todayLeaf);

					// Trigger a layout update
					parent.recomputeChildrenDimensions();

				} catch (error) {
					console.log('DNP: Failed to move tab:', error);
				}
			} else {
				console.log('DNP: Today\'s note already in correct position or not enough tabs');
			}
		} else {
			console.log('DNP: No need to move today\'s note as we did not pin it');
		}

		console.log('................................................');
	}
}
