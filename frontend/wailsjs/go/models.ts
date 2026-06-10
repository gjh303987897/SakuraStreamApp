export namespace main {
	
	export class ClientSettings {
	    backend_base: string;
	    history_enabled: boolean;
	    history_retention_days: number;
	    language: string;
	    theme: string;
	
	    static createFrom(source: any = {}) {
	        return new ClientSettings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.backend_base = source["backend_base"];
	        this.history_enabled = source["history_enabled"];
	        this.history_retention_days = source["history_retention_days"];
	        this.language = source["language"];
	        this.theme = source["theme"];
	    }
	}
	export class HistoryItem {
	    id: number;
	    platform: string;
	    video_vid: string;
	    creator_id: string;
	    creator_name: string;
	    platform_vid: string;
	    title: string;
	    cover_url: string;
	    upload_time: string;
	    download_time: string;
	    last_watched_at: string;
	    watch_count: number;
	    last_position_seconds: number;
	    created_at: string;
	    updated_at: string;
	
	    static createFrom(source: any = {}) {
	        return new HistoryItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.platform = source["platform"];
	        this.video_vid = source["video_vid"];
	        this.creator_id = source["creator_id"];
	        this.creator_name = source["creator_name"];
	        this.platform_vid = source["platform_vid"];
	        this.title = source["title"];
	        this.cover_url = source["cover_url"];
	        this.upload_time = source["upload_time"];
	        this.download_time = source["download_time"];
	        this.last_watched_at = source["last_watched_at"];
	        this.watch_count = source["watch_count"];
	        this.last_position_seconds = source["last_position_seconds"];
	        this.created_at = source["created_at"];
	        this.updated_at = source["updated_at"];
	    }
	}
	export class Playlist {
	    id: number;
	    name: string;
	    type: string;
	    cover_video_platform: string;
	    cover_video_vid: string;
	    custom_cover_path: string;
	    custom_cover_data_url: string;
	    created_at: string;
	    updated_at: string;
	
	    static createFrom(source: any = {}) {
	        return new Playlist(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.type = source["type"];
	        this.cover_video_platform = source["cover_video_platform"];
	        this.cover_video_vid = source["cover_video_vid"];
	        this.custom_cover_path = source["custom_cover_path"];
	        this.custom_cover_data_url = source["custom_cover_data_url"];
	        this.created_at = source["created_at"];
	        this.updated_at = source["updated_at"];
	    }
	}
	export class PlaylistItem {
	    id: number;
	    playlist_id: number;
	    platform: string;
	    video_vid: string;
	    creator_id: string;
	    creator_name: string;
	    platform_vid: string;
	    title: string;
	    cover_url: string;
	    upload_time: string;
	    download_time: string;
	    sort_order: number;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new PlaylistItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.playlist_id = source["playlist_id"];
	        this.platform = source["platform"];
	        this.video_vid = source["video_vid"];
	        this.creator_id = source["creator_id"];
	        this.creator_name = source["creator_name"];
	        this.platform_vid = source["platform_vid"];
	        this.title = source["title"];
	        this.cover_url = source["cover_url"];
	        this.upload_time = source["upload_time"];
	        this.download_time = source["download_time"];
	        this.sort_order = source["sort_order"];
	        this.created_at = source["created_at"];
	    }
	}
	export class PrivacyRule {
	    id: number;
	    type: string;
	    platform: string;
	    creator_id: string;
	    creator_name: string;
	    video_vid: string;
	    platform_vid: string;
	    title: string;
	    cover_url: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new PrivacyRule(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.type = source["type"];
	        this.platform = source["platform"];
	        this.creator_id = source["creator_id"];
	        this.creator_name = source["creator_name"];
	        this.video_vid = source["video_vid"];
	        this.platform_vid = source["platform_vid"];
	        this.title = source["title"];
	        this.cover_url = source["cover_url"];
	        this.created_at = source["created_at"];
	    }
	}
	export class VideoRef {
	    platform: string;
	    video_vid: string;
	    creator_id: string;
	    creator_name: string;
	    platform_vid: string;
	    title: string;
	    cover_url: string;
	    upload_time: string;
	    download_time: string;
	
	    static createFrom(source: any = {}) {
	        return new VideoRef(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.platform = source["platform"];
	        this.video_vid = source["video_vid"];
	        this.creator_id = source["creator_id"];
	        this.creator_name = source["creator_name"];
	        this.platform_vid = source["platform_vid"];
	        this.title = source["title"];
	        this.cover_url = source["cover_url"];
	        this.upload_time = source["upload_time"];
	        this.download_time = source["download_time"];
	    }
	}

}

