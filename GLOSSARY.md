# Weave

A real-time collaborative workspace for documents and sites where humans and AI co-create on a shared canvas.

## Language

### Workspace & Structure

**Workspace**:
The top-level collaborative environment housing documents, collaborators, and workspace settings.
_Avoid_: Space, project, tenant

**Document**:
The primary collaborative entity containing structured content, metadata, and an optional hierarchy of child documents.
_Avoid_: File, note, article, post

**Document Tree**:
The nested hierarchy of documents representing the organizational structure of a workspace.
_Avoid_: Folder structure, directory tree, file tree

**Page**:
A discrete content canvas belonging to a document.
_Avoid_: Sheet, tab, screen, subdocument

**Site**:
A published or previewable multi-page prototype derived from documents within the workspace.
_Avoid_: Website, web app, landing page

### Content & Canvas

**Block**:
The atomic, addressable unit of content within a page, identified by a stable identifier.
_Avoid_: Element, node, paragraph, component

**Block Handle**:
The direct-manipulation control adjacent to a block used for dragging, transforming, or operating on that block.
_Avoid_: Gutter icon, drag handle, action grip

**Outline**:
The live hierarchical overview of headings within the active document used for orientation and rapid navigation.
_Avoid_: Table of contents, TOC, heading list

**Callout**:
An emphasized container block highlighting important contextual notices, tips, or warnings.
_Avoid_: Alert box, tip box, banner

**Toggle Block**:
A collapsible container block that can expand or hide its nested child content.
_Avoid_: Accordion, fold, disclosure block

**Cover**:
A header visual displayed at the top of a document to establish visual identity.
_Avoid_: Banner image, header image, top photo

**Slash Command**:
An inline popover menu triggered by typing `/` to insert or transform blocks.
_Avoid_: Quick menu, insert dropdown, popup menu

**Bubble Menu**:
A contextual floating toolbar that appears directly over active text selections for quick formatting.
_Avoid_: Floating toolbar, selection popup, hover bar

### Collaboration & Identity

**Collaborator**:
A user actively viewing, editing, or contributing to a document or workspace.
_Avoid_: Member, editor, peer, worker

**Presence**:
The real-time visual manifestation of an active collaborator, including their cursor, selection, and assigned hue.
_Avoid_: Online indicator, awareness, cursor tracking

**Room**:
The live collaborative synchronization boundary for a document where active participants broadcast edits and presence.
_Avoid_: Channel, session, socket room

**Comment**:
An annotated discussion thread anchored to a specific text span or block.
_Avoid_: Note, feedback, remark

**Generation**:
A discrete revision milestone tracking content evolution and AI iteration on a document.
_Avoid_: Version, revision, snapshot
