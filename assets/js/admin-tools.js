/* global jQuery, wp, dotesFiscalTools */
/**
 * Dotes Fiscal - plugin page tools: "Apply to a category" (preview count,
 * confirmation and batches), NCM search, and the Support tab (system
 * information and the frequent questions). Tabs are switched by admin-page.js.
 */
jQuery( function ( $ ) {
	'use strict';

	var __ = wp.i18n.__;
	var _n = wp.i18n._n;
	var sprintf = wp.i18n.sprintf;

	function post( action, data ) {
		return $.post( dotesFiscalTools.ajaxUrl, $.extend( { action: action, nonce: dotesFiscalTools.nonce }, data ) );
	}

	// Apply to a category.
	var $form = $( '#dotes-fiscal-category-form' );
	var $count = $form.find( '.dotes-fiscal-category-count' );
	var $submit = $form.find( 'button[type="submit"]' );
	var $progress = $form.find( '.dotes-fiscal-progress' );
	var total = 0;

	$form.find( '#dotes-fiscal-category' ).on( 'change', function () {
		var term = parseInt( $( this ).val(), 10 ) || 0;
		total = 0;
		$submit.prop( 'disabled', true );
		$count.text( '' );
		if ( ! term ) {
			return;
		}
		$count.text( __( 'Counting…', 'dotes-fiscal' ) );
		post( 'dotes_fiscal_category_count', { term: term } ).done( function ( res ) {
			if ( ! res || ! res.success ) {
				$count.text( __( 'Could not count the products.', 'dotes-fiscal' ) );
				return;
			}
			total = res.data.count;
			/* translators: 1: number of products, 2: number missing fiscal data. */
			$count.text( sprintf( _n( '%1$d product (%2$d missing fiscal data)', '%1$d products (%2$d missing fiscal data)', total, 'dotes-fiscal' ), total, res.data.missing ) );
			$submit.prop( 'disabled', 0 === total );
		} );
	} );

	function runBatch( data, offset, changed ) {
		post( 'dotes_fiscal_category_apply', $.extend( {}, data, { offset: offset } ) ).done( function ( res ) {
			if ( ! res || ! res.success ) {
				$progress.text( res && res.data && res.data.message ? res.data.message : __( 'Something went wrong. Try again.', 'dotes-fiscal' ) );
				$submit.prop( 'disabled', false );
				return;
			}
			changed += res.data.changed;
			if ( ! res.data.done ) {
				/* translators: 1: products processed, 2: total. */
				$progress.text( sprintf( __( 'Working… %1$d of %2$d', 'dotes-fiscal' ), res.data.next, res.data.total ) );
				runBatch( data, res.data.next, changed );
				return;
			}
			/* translators: %d: number of products. */
			$progress.text( sprintf( _n( 'Done: %d product updated.', 'Done: %d products updated.', changed, 'dotes-fiscal' ), changed ) );
			$submit.prop( 'disabled', false );
		} ).fail( function () {
			$progress.text( __( 'Something went wrong. Try again.', 'dotes-fiscal' ) );
			$submit.prop( 'disabled', false );
		} );
	}

	$form.on( 'submit', function ( e ) {
		e.preventDefault();
		var data = {};
		var filled = 0;
		$.each( $form.serializeArray(), function ( i, field ) {
			data[ field.name ] = field.value;
			if ( 0 === field.name.indexOf( 'fields[' ) && '' !== $.trim( field.value ) ) {
				filled++;
			}
		} );
		if ( ! filled ) {
			window.alert( __( 'Fill at least one field to apply.', 'dotes-fiscal' ) );
			return;
		}
		/* translators: %d: number of products. */
		if ( ! window.confirm( sprintf( _n( 'Apply these fiscal fields to %d product?', 'Apply these fiscal fields to %d products?', total, 'dotes-fiscal' ), total ) ) ) {
			return;
		}
		$submit.prop( 'disabled', true );
		$progress.text( __( 'Working…', 'dotes-fiscal' ) );
		runBatch( data, 0, 0 );
	} );

	// NCM search.
	var $query = $( '#dotes-fiscal-ncm-query' );
	var $results = $( '.dotes-fiscal-ncm-results' );

	function searchNcm() {
		var search = $.trim( $query.val() );
		if ( search.length < 2 ) {
			return;
		}
		post( 'dotes_fiscal_ncm_search', { search: search } ).done( function ( res ) {
			var $body = $results.find( 'tbody' ).empty();
			var rows = res && res.success ? res.data.results : [];
			if ( ! rows.length ) {
				$body.append( $( '<tr><td colspan="2"></td></tr>' ).find( 'td' ).text( __( 'No code found.', 'dotes-fiscal' ) ).end() );
			}
			$.each( rows, function ( i, row ) {
				$body.append( $( '<tr>' ).append( $( '<td>' ).append( $( '<code>' ).text( row.code ) ), $( '<td>' ).text( row.description ) ) );
			} );
			$results.prop( 'hidden', false );
		} );
	}

	$( '#dotes-fiscal-ncm-button' ).on( 'click', searchNcm );
	$query.on( 'keydown', function ( e ) {
		if ( 'Enter' === e.key ) {
			e.preventDefault();
			searchNcm();
		}
	} );

	// Tax classification (IBS/CBS) search.
	var $cctQuery = $( '#dotes-fiscal-cclasstrib-query' );
	var $cctResults = $( '.dotes-fiscal-cclasstrib-results' );

	function searchCclasstrib() {
		var search = $.trim( $cctQuery.val() );
		if ( search.length < 2 ) {
			return;
		}
		post( 'dotes_fiscal_cclasstrib_search', { search: search } ).done( function ( res ) {
			var $body = $cctResults.find( 'tbody' ).empty();
			var rows = res && res.success ? res.data.results : [];
			if ( ! rows.length ) {
				$body.append( $( '<tr><td colspan="2"></td></tr>' ).find( 'td' ).text( __( 'No classification found.', 'dotes-fiscal' ) ).end() );
			}
			$.each( rows, function ( i, row ) {
				var $text = $( '<td>' ).append( $( '<span>' ).text( row.description ), $( '<br>' ), $( '<small>' ).text( row.cst + ( row.ncm ? ' · ' + row.ncm : '' ) ) );
				$body.append( $( '<tr>' ).append( $( '<td>' ).append( $( '<code>' ).text( row.code ) ), $text ) );
			} );
			$cctResults.prop( 'hidden', false );
		} );
	}

	$( '#dotes-fiscal-cclasstrib-button' ).on( 'click', searchCclasstrib );
	$cctQuery.on( 'keydown', function ( e ) {
		if ( 'Enter' === e.key ) {
			e.preventDefault();
			searchCclasstrib();
		}
	} );

	// Support tab.
	$( '.dotes-fiscal-page .faq-question' ).on( 'click', function () {
		var $item = $( this ).closest( '.faq-item' ).toggleClass( 'active' );
		$( this ).attr( 'aria-expanded', $item.hasClass( 'active' ) ? 'true' : 'false' );
	} ).on( 'keydown', function ( e ) {
		if ( 'Enter' === e.key || ' ' === e.key ) {
			e.preventDefault();
			$( this ).trigger( 'click' );
		}
	} );

	function systemInfoText() {
		var text = 'DOTES FISCAL\n\n';
		$( '#subtab-system .form-table tr' ).each( function () {
			var label = $.trim( $( this ).find( 'th' ).text() );
			var value = $.trim( $( this ).find( 'td code' ).text() );
			if ( label && value ) {
				text += label + ': ' + value + '\n';
			}
		} );
		return text;
	}

	$( '#dotes-fiscal-download-info' ).on( 'click', function () {
		var blob = new Blob( [ systemInfoText() ], { type: 'text/plain;charset=utf-8' } );
		var link = document.createElement( 'a' );
		link.href = URL.createObjectURL( blob );
		link.download = 'dotes-fiscal-system.txt';
		document.body.appendChild( link );
		link.click();
		document.body.removeChild( link );
		window.setTimeout( function () {
			URL.revokeObjectURL( link.href );
		}, 1000 );
	} );

	$( '#dotes-fiscal-copy-info' ).on( 'click', function () {
		var text = systemInfoText();
		var done = function () {
			window.alert( __( 'System information copied.', 'dotes-fiscal' ) );
		};
		if ( navigator.clipboard && navigator.clipboard.writeText ) {
			navigator.clipboard.writeText( text ).then( done ).catch( function () {
				window.prompt( __( 'Copy the system information:', 'dotes-fiscal' ), text );
			} );
		} else {
			window.prompt( __( 'Copy the system information:', 'dotes-fiscal' ), text );
		}
	} );
} );
